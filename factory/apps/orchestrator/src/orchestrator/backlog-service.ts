// The backlog (thesis 2.4.2, 2.5.1): tasks a person adds or reorders, the tasks an approved
// decomposition proposes, follow-ups when an executor hands work back, defects QA found, and
// what happens when a task is DONE.
import { isKindRow, splitKind } from '../context/factory-knowledge.ts';
import {
  AgentRole,
  ApprovalGate,
  EFFORT_LEVELS,
  EventType,
  REVIEWER_ROLES,
  TASK_ID_PREFIX,
  TASK_PRIORITIES,
  TaskPriority,
  TaskState,
  type ArtifactVersion,
  type Effort,
  type NewTaskRequest,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import { isEffort } from '../domain/effort.ts';
import { hasDesignFixLeft } from '../domain/state-machine.ts';
import type {
  AgentResult,
  BacklogItem,
  Defect,
  Handback,
  ReviewFinding,
  Upstream,
} from '../runtime/provider.ts';
import { BRAND_CHANGE_REPORT, isSystemFix, type DesignFix } from './design-fixes.ts';
import { DESIGN_SYSTEM_BUILD_KIND } from '../quality/consistency/backlog-gates.ts';

/** The title of a designer's fix of the approved design a design review found wrong. */
const DESIGN_FIX_TITLE = 'Fix the design';
import { OrchestratorPart } from './orchestrator-part.ts';
import { buildsOnBrand, findBrandTask } from './brand-dependants.ts';
import { readBrandAsChosen } from './brand-variants.ts';
import { listApprovedArtifacts } from './mockup-artifacts.ts';
import { TransitionType } from '../domain/transition-input.ts';

/** Who created a task a person added. */
const CREATED_BY_HUMAN = 'human';
/** What a follow-up of a handback asks of each role that can take one. */
const FOLLOW_UP: Readonly<
  Record<Handback['to'], { kind: string; gate: ApprovalGate; ask: string }>
> = {
  [AgentRole.SolutionArchitect]: {
    kind: 'Contract amendment',
    gate: ApprovalGate.ApiContract,
    ask: 'cannot be built on the approved contract: {reason}. Amend the contract and the data model so it can, and propose the tasks the change needs.',
  },
  [AgentRole.ProductAnalyst]: {
    kind: 'Requirement clarification',
    gate: ApprovalGate.ProductSpec,
    ask: 'found a gap in the approved specification: {reason}. Clarify the requirement in the specification.',
  },
  // A colour, a surface or an icon the brand does not give (run-8: they became questions to the owner).
  [AgentRole.Designer]: {
    kind: 'Brand change',
    gate: ApprovalGate.Brand,
    ask: `needs what the approved brand does not give: {reason}. Change the brand so it does. ${BRAND_CHANGE_REPORT}`,
  },
};

/** A task another role does so that the task it came from can go on. */
interface FollowUpRequest {
  readonly role: Handback['to'] | AgentRole.FrontendAgent;
  readonly kind: string;
  readonly gate: ApprovalGate | null;
  /** Tasks the follow-up waits for (the designer's fix before its port). */
  readonly dependsOn?: readonly string[];
  readonly title: string;
  /** What the follow-up asks, after the origin task's id and title. */
  readonly ask: string;
  readonly criteria: readonly string[];
  /** Why, for the event. */
  readonly reason: string;
}

/** A finding of the design itself as the designer's criterion: where, and what is wrong. */
const describeDesignFinding = (finding: ReviewFinding): string =>
  `[${finding.rule}] ${finding.file}: ${finding.message}`;

/** The follow-up's criterion: the reason and what it is about (AC, endpoints, fields), which run-8 lost. */
const describeHandbackCriterion = (handback: Handback): string =>
  handback.refs.length
    ? `${handback.reason} (about: ${handback.refs.join(', ')})`
    : handback.reason;

/** Which approval of which file a version records. */
const describeVersioned = (artifact: Pick<ArtifactVersion, 'taskId' | 'runId' | 'path'>): string =>
  `${artifact.taskId}|${artifact.runId}|${artifact.path}`;

/**
 * An artifact's id counts the approvals of its type across all its files (design@3): the version
 * counts one file's, so a type with several files — every screen design adds its own beside
 * components.md — would repeat an id (run-11: a second design@1).
 */
function buildArtifactId(type: string, artifacts: readonly ArtifactVersion[]): string {
  const taken = new Set(artifacts.map(artifact => artifact.id));
  let count = artifacts.filter(artifact => artifact.type === type).length + 1;
  while (taken.has(`${type}@${count}`)) count += 1;
  return `${type}@${count}`;
}

export class BacklogService extends OrchestratorPart {
  /** A task a person creates in the console: same cycle as a backlog task, counted apart (thesis 2.4.2). */
  createTask(request: NewTaskRequest): Task {
    const task = this.describeNewTask(request, {
      // The role's prefix (F-nn frontend, B-nn backend…), the next free number (run-3, case 55).
      id: this.kernel.allocateTaskId(TASK_ID_PREFIX[request.role]),
      projectId: this.deps.projectId,
    });
    this.store.saveTask(task);
    this.kernel.publish(EventType.TaskCreated, task, {
      source: CREATED_BY_HUMAN,
      role: task.role,
      title: task.title,
      priority: task.priority ?? TaskPriority.Medium,
    });
    this.pipeline.scheduleTasks();
    return this.kernel.requireTask(task.id);
  }

  /** A person's task checked and written out, not yet saved (the backlog, or the Agent lab's copy). */
  describeNewTask(
    request: NewTaskRequest,
    where: { readonly id: string; readonly projectId: string }
  ): Task {
    const criteria = (request.acceptanceCriteria ?? []).map(text => text.trim()).filter(Boolean);
    this.assertValidRequest(request, criteria);
    return {
      ...where,
      title: request.title.trim(),
      description: request.description.trim(),
      role: request.role,
      kind: request.kind,
      state: TaskState.Created,
      dependsOn: [...new Set(request.dependsOn ?? [])],
      acceptanceCriteria: criteria.map((text, i) => ({ id: `AC-${i + 1}`, text })),
      domainRules: [...(request.domainRules ?? [])],
      gate: request.gate ?? null,
      ...(request.priority ? { priority: request.priority } : {}),
      ...copyRequestLists(request),
      ...(request.ui ? { ui: structuredClone(request.ui) } : {}),
      createdBy: CREATED_BY_HUMAN,
      attempt: 0,
      blockedReason: null,
      updatedAt: new Date().toISOString(),
    };
  }

  private assertValidRequest(request: NewTaskRequest, criteria: readonly string[]): void {
    if (!request.title?.trim()) throw new Error('a task needs a title');
    if (!request.description?.trim()) throw new Error('a task needs a description: what and why');
    if (!criteria.length) throw new Error('a task needs at least one acceptance criterion');
    this.assertTakesTasks(request.role);
    this.assertKind(request.role, request.kind);
    if (request.priority) assertPriority(request.priority);
    this.assertKnownDependencies(request.dependsOn ?? []);
  }

  private assertKind(role: AgentRole, kind: string): void {
    const kinds = this.listKinds(role);
    // `Bug fix (Write endpoint)`: both parts are kinds of the role (run-3 review, case 77).
    if (kinds.length && !splitKind(kind, kinds).every(part => isKindRow(kinds, part)))
      throw new Error(
        `kind must be one of: ${kinds.join(', ')} (a bug fix may name the code: Bug fix (<kind>))`
      );
  }

  private assertKnownDependencies(dependsOn: readonly string[]): void {
    const known = new Set(this.store.listTasks(this.deps.projectId).map(task => task.id));
    const unknown = dependsOn.filter(id => !known.has(id));
    if (unknown.length) throw new Error(`unknown dependencies: ${unknown.join(', ')}`);
  }

  private assertTakesTasks(role: AgentRole): void {
    if (!this.deps.quality[role]) throw new Error(`${role} is not an agent of this project`);
    if (REVIEWER_ROLES.includes(role))
      throw new Error(
        `${role} reviews the runs of other tasks and takes no task of its own: reopen the task to have it reviewed again`
      );
  }

  /** Kinds of work a person may give a new task of the role (its stack skill index). */
  listKinds(role: AgentRole): string[] {
    return this.deps.contextBuilder.listKinds(role);
  }

  /** The person fixes the effort of a task's own runs, or (null) gives it back to the Factory. */
  setEffort(taskId: string, effort: Effort | null): Task {
    if (effort !== null && !isEffort(effort))
      throw new Error(`effort must be one of ${EFFORT_LEVELS.join(', ')}`);
    const { effort: _previous, ...task } = this.kernel.requireTask(taskId);
    const updated: Task = {
      ...task,
      ...(effort ? { effort } : {}),
      updatedAt: new Date().toISOString(),
    };
    this.store.saveTask(updated);
    this.kernel.publishEvent({
      type: EventType.TaskUpdated,
      taskId: updated.id,
      runId: null,
      data: { effort: effort ?? 'automatic' },
    });
    return updated;
  }

  /** The person changes which ready task of a role goes first. */
  setPriority(taskId: string, priority: TaskPriority): Task {
    assertPriority(priority);
    const task = this.kernel.requireTask(taskId);
    const updated: Task = { ...task, priority, updatedAt: new Date().toISOString() };
    this.store.saveTask(updated);
    this.kernel.publishEvent({
      type: EventType.TaskUpdated,
      taskId: updated.id,
      runId: null,
      data: { priority, from: task.priority ?? TaskPriority.Medium },
    });
    return updated;
  }

  /** The approved baseline as data: the newest specification, contract and data model (in approval order). */
  readUpstream(): Upstream {
    const order = [...new Set(this.store.listArtifacts().map(artifact => artifact.taskId))];
    const results = order.map(taskId => this.store.findLatestResult(taskId)).filter(isResult);
    const upstream = results.reduce<Upstream>(
      (baseline, result) => ({
        ...baseline,
        ...(result.specification ? { specification: result.specification } : {}),
        ...(result.contract ? { contract: result.contract } : {}),
        ...(result.dataModel ? { dataModel: result.dataModel } : {}),
      }),
      {}
    );
    const productName = this.readProductName(order);
    return productName ? { ...upstream, productName } : upstream;
  }

  /**
   * The product's name from its one home, product.variables.yaml; without a product repository
   * (the demo), the last approved brand with the owner's renames and chosen logo in place — never
   * the designer's last result alone (run-12: the prompt kept a name the owner had changed).
   */
  private readProductName(approvalOrder: readonly string[]): string | undefined {
    const named = this.deps.productName?.();
    if (named) return named;
    return approvalOrder
      .map(taskId => readBrandAsChosen(this.store, taskId)?.name)
      .filter(name => name !== undefined)
      .at(-1);
  }

  /**
   * At start: a DONE task whose artifacts were not versioned gets them now, in task order
   * (run-11: D-04's approval failed on a duplicate id after the task was already DONE).
   */
  versionMissingArtifacts(): void {
    const recorded = new Set(this.store.listArtifacts().map(describeVersioned));
    const done = this.store
      .listTasks(this.deps.projectId)
      .filter(task => task.state === TaskState.Done);
    for (const task of done) this.versionMissing(task, recorded);
  }

  /** The artifacts of a DONE task's approved result that no version records yet. */
  private versionMissing(task: Task, recorded: ReadonlySet<string>): void {
    const result = this.store.findLatestResult(task.id);
    if (!result) return;
    const missing = listApprovedArtifacts(result).filter(
      ref =>
        !recorded.has(describeVersioned({ taskId: task.id, runId: result.runId, path: ref.path }))
    );
    for (const ref of missing) this.versionArtifact(task, result, ref);
  }

  /** A task became DONE: version its artifacts, add the tasks it proposed, release the task that handed back. */
  completeTask(task: Task): void {
    const result = this.store.findLatestResult(task.id);
    if (!result) return;
    const versions = listApprovedArtifacts(result).map(ref =>
      this.versionArtifact(task, result, ref)
    );
    const created = this.createBacklogTasks(task, result.backlog ?? []);
    if (task.origin) this.releaseOrigin(task, { result, versions, created });
  }

  private versionArtifact(
    task: Task,
    result: AgentResult,
    ref: NonNullable<AgentResult['artifacts']>[number]
  ): ArtifactVersion {
    const artifacts = this.store.listArtifacts();
    const version =
      artifacts.filter(artifact => artifact.type === ref.type && artifact.path === ref.path)
        .length + 1;
    const artifact: ArtifactVersion = {
      id: buildArtifactId(ref.type, artifacts),
      type: ref.type,
      path: ref.path,
      version,
      taskId: task.id,
      runId: result.runId,
      createdAt: new Date().toISOString(),
    };
    this.store.saveArtifact(artifact);
    this.kernel.publishEvent({
      type: EventType.ArtifactVersioned,
      taskId: task.id,
      runId: result.runId,
      data: { ...artifact },
    });
    return artifact;
  }

  /** The task that handed back waits for the new tasks too and reads what resolved its handback. */
  private releaseOrigin(
    task: Task,
    done: { result: AgentResult; versions: readonly ArtifactVersion[]; created: readonly string[] }
  ): void {
    const origin = this.store.findTask(task.origin ?? '');
    if (!origin) return;
    if (done.created.length)
      this.store.saveTask({ ...origin, dependsOn: [...origin.dependsOn, ...done.created] });
    const what = [
      ...done.versions.map(version => version.id),
      ...(done.created.length ? [`new task(s) ${done.created.join(', ')}`] : []),
    ].join(', ');
    const note = `handback resolved by ${task.id}${what ? ` (${what})` : ''}: ${done.result.summary ?? ''}`;
    // The origin keeps what it was told when it began to wait: a design review's findings on its
    // own files wait with it for the designer's fix (run-11, N-01).
    const waited = this.store.readFeedback(origin.id);
    this.store.saveFeedback(origin.id, [waited, note.trim()].filter(Boolean).join('\n\n'));
  }

  /** Decomposition → backlog (thesis 2.5.1): approved proposals become tasks; existing ids are never overwritten. */
  private createBacklogTasks(source: Task, items: readonly BacklogItem[]): string[] {
    // The theme builds on the approved brand when the project has a designer.
    const brand = findBrandTask(this.store.listTasks(this.deps.projectId));
    const fresh = items.filter(item => !this.store.findTask(item.id));
    for (const item of fresh) this.createBacklogTask(source, item, brand?.id ?? null);
    return fresh.map(item => item.id);
  }

  private createBacklogTask(source: Task, item: BacklogItem, brandTaskId: string | null): void {
    const themed =
      brandTaskId !== null && buildsOnBrand(item) && !item.dependsOn.includes(brandTaskId);
    const task: Task = {
      id: item.id,
      projectId: this.deps.projectId,
      title: item.title,
      role: item.role,
      kind: item.kind,
      state: TaskState.Created,
      dependsOn: [...item.dependsOn, ...(themed ? [brandTaskId] : [])],
      acceptanceCriteria: item.acceptanceCriteria.map(ac => ({ ...ac })),
      domainRules: [...item.domainRules],
      gate: item.gate,
      ...copyOptionalFields(item),
      attempt: 0,
      blockedReason: null,
      updatedAt: new Date().toISOString(),
    };
    this.store.saveTask(task);
    this.kernel.publishEvent({
      type: EventType.TaskCreated,
      taskId: task.id,
      runId: null,
      data: { source: source.id, role: task.role, title: task.title },
    });
  }

  /**
   * The executor needs another role first (thesis 2.4.2): a follow-up task of
   * that role is created with a human gate, and the task waits for it instead
   * of blocking. A task that keeps handing back stops for a human (δ).
   */
  routeHandback(task: Task, handback: Handback): void {
    const reason = `handback to ${handback.to}: ${handback.reason}`;
    const counted: Task = { ...task, handbacks: (task.handbacks ?? 0) + 1 };
    this.store.saveTask(counted);
    if (task.attempt > this.kernel.getTransitionPolicy(task.role).maxAutoRework) {
      this.kernel.apply(
        counted,
        { type: TransitionType.HandedBack, reason, count: counted.handbacks },
        'handback'
      );
      return;
    }
    const asked = FOLLOW_UP[handback.to];
    const followUp = this.createFollowUp(task, {
      role: handback.to,
      kind: asked.kind,
      gate: asked.gate,
      title: `Resolve the handback of ${task.id}`,
      ask: asked.ask.replace('{reason}', handback.reason),
      criteria: [describeHandbackCriterion(handback)],
      reason: handback.reason,
    });
    const waiting: Task = { ...counted, dependsOn: [...task.dependsOn, followUp.id] };
    this.store.saveTask(waiting);
    this.kernel.apply(
      waiting,
      {
        type: TransitionType.HandedBack,
        reason: `${reason} → ${followUp.id}`,
        count: counted.handbacks,
      },
      'handback'
    );
  }

  /**
   * A design review found defects of the approved design itself (run-11, N-01): the designer gets a
   * task for each kind of fix, and the frontend task waits for them with the rest of the findings
   * as feedback, spending no rework. A task whose design keeps failing (its limit of design fixes,
   * never its own reworks: W-1) stops for a person.
   */
  routeDesignFixes(
    task: Task,
    fixes: ReadonlyMap<DesignFix, readonly ReviewFinding[]>,
    reason: string
  ): Task {
    if (!hasDesignFixLeft(task, this.kernel.getTransitionPolicy(task.role)))
      return this.kernel.apply(
        task,
        { type: TransitionType.DesignReviewResult, reason, designFix: true },
        'design review: the design'
      );
    const ids = [
      ...new Set(
        [...fixes].flatMap(([fix, findings]) => this.createDesignFix(task, fix, findings))
      ),
    ];
    const waiting: Task = { ...task, dependsOn: [...task.dependsOn, ...ids] };
    this.store.saveTask(waiting);
    return this.kernel.apply(
      waiting,
      {
        type: TransitionType.DesignReviewResult,
        reason: `${reason}\nThe design itself changes first (${ids.join(', ')}): carry the change over.`,
        designFix: true,
      },
      'design review: the design'
    );
  }

  /**
   * The tasks a screen waits for when its design itself is wrong: the designer's fix — one open fix
   * per kind takes the findings of every screen (run-11: two screens, two fixes of one file) — and
   * for the design system the port of its shared components, never a screen's own copy of them.
   */
  private createDesignFix(
    task: Task,
    fix: DesignFix,
    findings: readonly ReviewFinding[]
  ): string[] {
    const criteria = findings.map(describeDesignFinding);
    const open = this.findOpenDesignFix(fix);
    const designer = open
      ? this.extendDesignFix(open, task, criteria)
      : this.createFollowUp(task, {
          role: AgentRole.Designer,
          kind: fix.kind,
          gate: fix.gate,
          title: `${DESIGN_FIX_TITLE} for ${task.id}`,
          ask: fix.ask.replace('{findings}', criteria.join('; ')).replaceAll('{task}', task.id),
          criteria,
          reason: criteria.join('\n'),
        });
    if (!isSystemFix(fix)) return [designer.id];
    const port =
      this.findOpenPort(designer.id) ??
      this.createFollowUp(task, {
        role: AgentRole.FrontendAgent,
        kind: DESIGN_SYSTEM_BUILD_KIND,
        gate: null,
        title: `Port the design system fix ${designer.id}`,
        ask: `found a defect of the design system that ${designer.id} fixes in components.html. Port the changed templates to their shared components (fe-design-system), as the build tasks did: the same tags, classes and markup; every screen that uses them gets the fix.`,
        criteria,
        reason: `the shared components carry ${designer.id}`,
        dependsOn: [designer.id],
      });
    return [designer.id, port.id];
  }

  /** A designer's fix of this kind nobody started yet: it takes the findings of the next screen too. */
  private findOpenDesignFix(fix: DesignFix): Task | undefined {
    return this.store
      .listTasks(this.deps.projectId)
      .find(
        candidate =>
          candidate.role === AgentRole.Designer &&
          candidate.kind === fix.kind &&
          candidate.state === TaskState.Created &&
          candidate.title.startsWith(DESIGN_FIX_TITLE)
      );
  }

  /** The port of a designer's fix of the design system that nobody started yet. */
  private findOpenPort(designFixId: string): Task | undefined {
    return this.store
      .listTasks(this.deps.projectId)
      .find(
        candidate =>
          candidate.kind === DESIGN_SYSTEM_BUILD_KIND &&
          candidate.state === TaskState.Created &&
          candidate.dependsOn.includes(designFixId)
      );
  }

  /** The findings of one more screen join an open fix, each criterion once. */
  private extendDesignFix(open: Task, task: Task, criteria: readonly string[]): Task {
    const known = new Set(open.acceptanceCriteria.map(ac => ac.text));
    const added = criteria.filter(text => !known.has(text));
    const extended: Task = {
      ...open,
      description: `${open.description} ${task.id} (${task.title}) waits for it too.`,
      acceptanceCriteria: [
        ...open.acceptanceCriteria,
        ...added.map((text, i) => ({ id: `AC-${open.acceptanceCriteria.length + i + 1}`, text })),
      ],
      updatedAt: new Date().toISOString(),
    };
    this.store.saveTask(extended);
    return extended;
  }

  private createFollowUp(task: Task, request: FollowUpRequest): Task {
    const created: Task = {
      id: this.kernel.allocateTaskId(TASK_ID_PREFIX[request.role]),
      projectId: this.deps.projectId,
      title: request.title,
      description: `${task.id} (${task.title}) ${request.ask} ${task.id} waits for this task.`,
      role: request.role,
      kind: request.kind,
      state: TaskState.Created,
      dependsOn: [...(request.dependsOn ?? [])],
      acceptanceCriteria: request.criteria.map((text, i) => ({ id: `AC-${i + 1}`, text })),
      domainRules: task.domainRules,
      gate: request.gate,
      origin: task.id,
      attempt: 0,
      blockedReason: null,
      updatedAt: new Date().toISOString(),
    };
    this.store.saveTask(created);
    this.kernel.publishEvent({
      type: EventType.TaskCreated,
      taskId: created.id,
      runId: null,
      data: { source: task.id, role: created.role, title: created.title, reason: request.reason },
    });
    return created;
  }

  /**
   * QA found defects (thesis 2.5.3): each finished task that owns one goes back
   * to REWORK with the defect as feedback, and the QA task waits (CREATED) until
   * they are DONE again, then re-verifies. A defect never changes the QA task's
   * own verdict: its tests were valid, the product was not.
   */
  routeDefects(qaTask: Task, defects: readonly Defect[]): void {
    this.returnDefectsToOwners(qaTask, defects);
    const summary = defects.map(summarizeDefect).join('; ');
    this.kernel.apply(
      qaTask,
      { type: TransitionType.DefectsReported, reason: `re-verify after fixes: ${summary}` },
      'qa: defects'
    );
  }

  /**
   * Each owner of a defect gets it back, and nothing else changes: a task's own verification
   * that found defects of the tasks it carried keeps its own verdict (run-6, F-03 found one of
   * F-01: the QA task's transition crashed the orchestrator).
   */
  returnDefectsToOwners(qaTask: Task, defects: readonly Defect[]): void {
    const owners = [...new Set(defects.map(defect => defect.taskId))];
    for (const taskId of owners) {
      const own = defects.filter(defect => defect.taskId === taskId);
      this.returnToOwner(
        taskId,
        own.map(defect => describeDefect(qaTask, defect)).join('\n'),
        qaTask
      );
    }
  }

  /** A done task goes back to REWORK with the defects; one still in work reads them as feedback. */
  private returnToOwner(taskId: string, reason: string, qaTask: Task): void {
    const target = this.store.findTask(taskId);
    if (!target) return;
    if (target.state === TaskState.Done)
      this.kernel.apply(target, { type: TransitionType.DefectFound, reason }, `qa: ${qaTask.id}`);
    else this.appendFeedback(taskId, reason);
  }
}

/** What a backlog item may carry beyond its title, criteria and rules. */
function copyOptionalFields(item: BacklogItem): Partial<Task> {
  const description = item.description?.trim();
  return {
    ...(description ? { description } : {}),
    ...copyLists(item),
    ...(item.verifies ? { verifies: [...item.verifies] } : {}),
    ...(item.review !== undefined ? { review: item.review } : {}),
    ...(item.priority ? { priority: item.priority } : {}),
    ...(item.ui ? { ui: structuredClone(item.ui) } : {}),
  };
}

/** The lists of a person's (or the lab's drafted) task that it keeps only when they hold something. */
function copyRequestLists(
  request: NewTaskRequest
): Pick<Task, 'covers' | 'operations' | 'additionalKinds'> {
  return {
    ...(request.covers?.length ? { covers: [...request.covers] } : {}),
    ...(request.operations?.length ? { operations: [...request.operations] } : {}),
    ...(request.additionalKinds?.length ? { additionalKinds: [...request.additionalKinds] } : {}),
  };
}

/** The lists of a backlog item that a task keeps only when they hold something. */
function copyLists(item: BacklogItem): Pick<Task, 'covers' | 'operations' | 'additionalKinds'> {
  return {
    ...(item.covers?.length ? { covers: [...item.covers] } : {}),
    ...(item.operations?.length ? { operations: [...item.operations] } : {}),
    ...(item.additionalKinds?.length ? { additionalKinds: [...item.additionalKinds] } : {}),
  };
}

function assertPriority(priority: TaskPriority): void {
  if (!TASK_PRIORITIES.includes(priority))
    throw new Error(`priority must be one of ${TASK_PRIORITIES.join(', ')}`);
}

const isResult = (result: AgentResult | undefined): result is AgentResult => result !== undefined;

const formatOptional = (prefix: string, value: string | undefined): string =>
  value ? `${prefix}${value}` : '';

function describeDefect(qaTask: Task, defect: Defect): string {
  const where = `${formatOptional(' ', defect.acId)}${formatOptional(' ', defect.ruleId)}`;
  return `QA ${qaTask.id} ${defect.id}${where}: ${defect.title} — test ${defect.test}: expected ${defect.expected}; actual ${defect.actual}`;
}

function summarizeDefect(defect: Defect): string {
  return `${defect.id} ${defect.taskId}${formatOptional(' ', defect.acId)}: ${defect.title}`;
}
