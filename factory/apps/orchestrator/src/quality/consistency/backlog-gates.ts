// product-analyst / solution-architect: the proposed backlog is a valid dependency graph of known
// roles, kinds and rules (thesis 2.4.2), and it delivers the approved baseline.
import { AgentRole, ApprovalGate } from '../../../../../packages/contracts/src/index.ts';
import type { BacklogItem, Upstream } from '../../runtime/provider.ts';
import { failProblems, judgeProblems, summarizeItems, type GateVerdict } from '../gates/verdict.ts';
import { findDuplicates, type DomainCatalog } from './factory-knowledge.ts';
import { describeOperation } from './operations.ts';
import { isKindRow, splitKind } from '../../context/factory-knowledge.ts';

export interface BacklogContext {
  /** Ids already in the project's backlog. */
  readonly existing: ReadonlySet<string>;
  /** Roles the project enables. */
  readonly roles: ReadonlySet<AgentRole>;
  /** Kinds of work per role with a stack profile (its skill index rows). */
  readonly kindsByRole: ReadonlyMap<AgentRole, readonly string[]>;
  readonly catalog: DomainCatalog;
}

const NO_BACKLOG = 'the result has no backlog';

/** Kinds of the designer's tasks that come before the screens (skill backlog-decomposition, rule 10). */
export enum DesignKind {
  DesignSystem = 'Design system',
  ScreenDesign = 'Screen design',
}
/** The frontend kind that ports the whole approved design system to shared components (rule 10). */
export const DESIGN_SYSTEM_BUILD_KIND = 'Design system build';
const DESIGN_RULE = '(backlog-decomposition rule 10)';
/** The theme and the layout shell build on the brand and need no screen design (rule 10). */
const SHELL_KIND = /^Theme\b/;

/** Ready(v) needs an acyclic graph: the first cycle of the proposed tasks, or null. */
class DependencyGraph {
  private readonly edges: ReadonlyMap<string, readonly string[]>;
  private readonly visiting = new Set<string>();
  private readonly done = new Set<string>();

  constructor(items: readonly BacklogItem[]) {
    const ids = new Set(items.map(item => item.id));
    this.edges = new Map(
      items.map(item => [item.id, item.dependsOn.filter(dependency => ids.has(dependency))])
    );
  }

  findCycle(): string[] | null {
    for (const id of this.edges.keys()) {
      const cycle = this.visit(id, []);
      if (cycle) return cycle;
    }
    return null;
  }

  private visit(id: string, path: readonly string[]): string[] | null {
    if (this.done.has(id)) return null;
    if (this.visiting.has(id)) return [...path.slice(path.indexOf(id)), id];
    this.visiting.add(id);
    const cycle = (this.edges.get(id) ?? [])
      .map(next => this.visit(next, [...path, id]))
      .find(found => found !== null);
    this.visiting.delete(id);
    this.done.add(id);
    return cycle ?? null;
  }
}

class BacklogItemCheck {
  private readonly context: BacklogContext;
  private readonly proposed: ReadonlySet<string>;

  constructor(context: BacklogContext, items: readonly BacklogItem[]) {
    this.context = context;
    this.proposed = new Set(items.map(item => item.id));
  }

  check(item: BacklogItem): string[] {
    return [...this.checkPlace(item), ...this.checkContent(item), ...this.checkLinks(item)];
  }

  private isKnown(id: string): boolean {
    return this.proposed.has(id) || this.context.existing.has(id);
  }

  /** A new task of an enabled role and a kind its stack knows. */
  private checkPlace(item: BacklogItem): string[] {
    const kinds = this.context.kindsByRole.get(item.role);
    const isKnown = (kind: string): boolean =>
      !kinds || splitKind(kind, kinds).every(part => isKindRow(kinds, part));
    const knownKind = isKnown(item.kind);
    const unknownAdditional = (item.additionalKinds ?? []).filter(kind => !isKnown(kind));
    return [
      ...(this.context.existing.has(item.id) ? [`${item.id}: already in the backlog`] : []),
      ...(this.context.roles.has(item.role)
        ? []
        : [`${item.id}: role ${item.role} is not enabled in the project`]),
      ...(knownKind
        ? []
        : [`${item.id}: kind "${item.kind}" is not a row of the ${item.role} skill index`]),
      ...unknownAdditional.map(
        kind => `${item.id}: additional kind "${kind}" is not a row of the ${item.role} skill index`
      ),
    ];
  }

  private checkContent(item: BacklogItem): string[] {
    return [
      ...(item.acceptanceCriteria.length === 0 ? [`${item.id}: no acceptance criteria`] : []),
      ...findDuplicates(item.acceptanceCriteria.map(ac => ac.id)).map(
        id => `${item.id}: duplicate ${id}`
      ),
      ...item.domainRules
        .filter(rule => !this.context.catalog.has(rule))
        .map(rule => `${item.id}: ${rule} is not a rule of the domain package`),
    ];
  }

  private checkLinks(item: BacklogItem): string[] {
    const verifies = item.verifies ?? [];
    return [
      ...item.dependsOn
        .filter(id => !this.isKnown(id))
        .map(id => `${item.id}: depends on unknown ${id}`),
      ...verifies.filter(id => !this.isKnown(id)).map(id => `${item.id}: verifies unknown ${id}`),
      ...verifies
        .filter(id => this.isKnown(id) && !item.dependsOn.includes(id))
        .map(id => `${item.id}: verifies ${id} but does not wait for it`),
    ];
  }
}

/** Whether `from` reaches `to` through dependencies. */
function dependsOnTransitively(
  items: ReadonlyMap<string, BacklogItem>,
  from: string,
  to: string
): boolean {
  const seen = new Set<string>();
  const queue = [...(items.get(from)?.dependsOn ?? [])];
  while (queue.length) {
    const next = queue.shift() ?? '';
    if (next === to) return true;
    if (seen.has(next)) continue;
    seen.add(next);
    queue.push(...(items.get(next)?.dependsOn ?? []));
  }
  return false;
}

/**
 * Tasks of one role that rely on the same domain rule and may run at the same time (run-4, case 44:
 * B-07 and B-08 each wrote their own BKG-INV-003 check). Not a failure — access rules are on almost
 * every endpoint — but a note for the person who approves the backlog: who writes the shared code?
 */
export function findParallelSharedRules(items: readonly BacklogItem[]): string[] {
  const byId = new Map(items.map(item => [item.id, item]));
  const isParallel = (first: BacklogItem, second: BacklogItem): boolean =>
    !dependsOnTransitively(byId, first.id, second.id) &&
    !dependsOnTransitively(byId, second.id, first.id);
  const notes: string[] = [];
  items.forEach((first, index) => {
    for (const second of items.slice(index + 1).filter(item => item.role === first.role)) {
      const shared = first.domainRules.filter(rule => second.domainRules.includes(rule));
      if (shared.length && isParallel(first, second))
        notes.push(
          `${first.id} and ${second.id} may run in parallel, both on ${shared.join(', ')}`
        );
    }
  });
  return notes;
}

/** Kinds of the frontend skill index that build a page of its own (a route). */
const ROUTED_SCREEN_KIND = /^(?:New routed screen|Page pattern\b)/;

/** A page with its own route; it needs the analyst's UI brief, and so a screen design (run-8: F-20, F-21). */
const isRoutedScreen = (item: BacklogItem): boolean =>
  item.role === AgentRole.FrontendAgent &&
  [item.kind, ...(item.additionalKinds ?? [])].some(kind => ROUTED_SCREEN_KIND.test(kind));

const isShellTask = (item: BacklogItem): boolean =>
  [item.kind, ...(item.additionalKinds ?? [])].some(kind => SHELL_KIND.test(kind));

const isDesignTask = (item: BacklogItem, kind: DesignKind): boolean =>
  item.role === AgentRole.Designer && item.kind === kind;

const isDesignSystemBuild = (item: BacklogItem): boolean =>
  item.role === AgentRole.FrontendAgent &&
  [item.kind, ...(item.additionalKinds ?? [])].includes(DESIGN_SYSTEM_BUILD_KIND);

/** Whether a task waits for another, directly or through the tasks it waits for. */
function createReachability(items: readonly BacklogItem[]): (from: string, to: string) => boolean {
  const byId = new Map(items.map(item => [item.id, item]));
  return (from, to) => {
    const seen = new Set<string>();
    const pending = [...(byId.get(from)?.dependsOn ?? [])];
    while (pending.length) {
      const id = pending.pop()!;
      if (id === to) return true;
      if (seen.has(id)) continue;
      seen.add(id);
      pending.push(...(byId.get(id)?.dependsOn ?? []));
    }
    return false;
  };
}

/** Designer tasks without the owner's gate on their mockups. */
const listUngatedDesigns = (items: readonly BacklogItem[]): string[] =>
  items
    .filter(item => Object.values(DesignKind).some(kind => isDesignTask(item, kind)))
    .filter(item => item.gate !== ApprovalGate.ScreenDesign)
    .map(item => `${item.id}: ${item.kind} needs gate ${ApprovalGate.ScreenDesign} ${DESIGN_RULE}`);

/** Exactly one task of a kind; the message when there is not. */
function checkSingle(found: readonly BacklogItem[], kind: string): string[] {
  return found.length === 1
    ? []
    : [`the backlog needs one ${kind} task, found ${found.length} ${DESIGN_RULE}`];
}

/**
 * The screen designs run one after another after the design system: each adds the components it
 * lacks to components.html, so two at once would write it both (one chain, no forks).
 */
function checkDesignChain(
  screens: readonly BacklogItem[],
  system: BacklogItem | undefined,
  reaches: (from: string, to: string) => boolean
): string[] {
  const ids = new Set(screens.map(item => item.id));
  const before = (item: BacklogItem): string[] => item.dependsOn.filter(id => ids.has(id));
  const unordered = screens
    .filter(item => system && !reaches(item.id, system.id))
    .map(
      item =>
        `${item.id}: ${DesignKind.ScreenDesign} waits for ${system!.id} (${DesignKind.DesignSystem}) ${DESIGN_RULE}`
    );
  const heads = screens.filter(item => before(item).length === 0);
  const forks = screens
    .flatMap(item => before(item))
    .filter((id, index, all) => all.indexOf(id) !== index);
  return [
    ...unordered,
    ...(heads.length > 1
      ? [
          `${heads.map(item => item.id).join(', ')}: the screen designs run one after another — each waits for the previous one ${DESIGN_RULE}`,
        ]
      : []),
    ...[...new Set(forks)].map(
      id => `${id}: two screen designs wait for it; they run one after another ${DESIGN_RULE}`
    ),
  ];
}

/**
 * The builds of the design system, reusable building blocks first, run one after another after
 * the last screen design: each waits for the previous one, so none builds what another does and a
 * composite finds the basics it is made of. Returns the problems and the last build.
 */
function checkBuildChain(
  builds: readonly BacklogItem[],
  screens: readonly BacklogItem[],
  reaches: (from: string, to: string) => boolean
): { readonly problems: string[]; readonly last: BacklogItem | undefined } {
  if (!builds.length)
    return {
      problems: [`the backlog needs ${DESIGN_SYSTEM_BUILD_KIND} tasks, found none ${DESIGN_RULE}`],
      last: undefined,
    };
  const unordered = builds.flatMap((build, index) =>
    builds
      .slice(index + 1)
      .filter(other => !reaches(build.id, other.id) && !reaches(other.id, build.id))
      .map(
        other =>
          `${build.id}, ${other.id}: the ${DESIGN_SYSTEM_BUILD_KIND} tasks run one after another — each waits for the previous one ${DESIGN_RULE}`
      )
  );
  const first = builds.filter(build => builds.every(other => !reaches(build.id, other.id)));
  const unwaited = first.flatMap(build =>
    screens
      .filter(screen => !reaches(build.id, screen.id))
      .map(
        screen =>
          `${build.id}: ${DESIGN_SYSTEM_BUILD_KIND} does not wait for ${screen.id} ${DESIGN_RULE}`
      )
  );
  const last = builds.find(build =>
    builds.every(other => other === build || reaches(build.id, other.id))
  );
  return { problems: [...unordered, ...unwaited], last };
}

/**
 * Design system, then the screen designs one after another, then the design system builds one
 * after another, then the screens: when the project has a designer, every screen with a UI brief
 * waits for a Screen design (run-7: the backlog planned 24 screens and no mockup) and for the last
 * build (run-8: one task per component drew things twice; run-11: one task for the whole system
 * ported it by a script and left eight components out).
 */
export function findDesignOrderGaps(items: readonly BacklogItem[]): string[] {
  const screenDesigns = items.filter(item => isDesignTask(item, DesignKind.ScreenDesign));
  const designs = screenDesigns.map(item => item.id);
  const pages = items
    .filter(item => item.role === AgentRole.FrontendAgent && item.ui)
    .filter(item => !isShellTask(item) && !isDesignSystemBuild(item));
  const undesigned = pages
    .filter(item => !item.dependsOn.some(id => designs.includes(id)))
    .map(
      item =>
        `${item.id}: a page, form or dialog with a UI brief names the ${DesignKind.ScreenDesign} that draws it in its own dependsOn (a form or a dialog: its page's), not only through another frontend task ${DESIGN_RULE}`
    );
  const unbriefed = items
    .filter(item => isRoutedScreen(item) && !item.ui && !isShellTask(item))
    .map(
      item =>
        `${item.id}: a routed screen (${item.kind}) needs the analyst's UI brief and its ${DesignKind.ScreenDesign} ${DESIGN_RULE}`
    );
  // A backlog that designs no screen at all (the demo seed) is judged by the briefs alone.
  if (!designs.length) return undesigned;
  const reaches = createReachability(items);
  const systems = items.filter(item => isDesignTask(item, DesignKind.DesignSystem));
  const chain = checkBuildChain(items.filter(isDesignSystemBuild), screenDesigns, reaches);
  const { last } = chain;
  const unbuilt = last
    ? pages
        .filter(item => !reaches(item.id, last.id))
        .map(
          item =>
            `${item.id}: a screen waits for ${last.id} (the last ${DESIGN_SYSTEM_BUILD_KIND}) ${DESIGN_RULE}`
        )
    : [];
  return [
    ...undesigned,
    ...unbriefed,
    ...checkSingle(systems, DesignKind.DesignSystem),
    ...checkDesignChain(screenDesigns, systems[0], reaches),
    ...chain.problems,
    ...unbuilt,
    ...listUngatedDesigns(items),
  ];
}

const describeRoles = (items: readonly BacklogItem[]): string =>
  [...new Set(items.map(item => item.role))]
    .map(role => `${items.filter(item => item.role === role).length} ${role}`)
    .join(', ');

/** The proposed tasks form a valid dependency graph of known roles, kinds and rules. */
export function checkBacklogGraph(
  items: readonly BacklogItem[] | undefined,
  context: BacklogContext
): GateVerdict {
  if (!items?.length) return failProblems([NO_BACKLOG]);
  const itemCheck = new BacklogItemCheck(context, items);
  const cycle = new DependencyGraph(items).findCycle();
  const problems = [
    ...findDuplicates(items.map(item => item.id)).map(id => `${id}: duplicate task id`),
    ...items.flatMap(item => itemCheck.check(item)),
    ...(cycle ? [`dependency cycle ${cycle.join(' → ')}`] : []),
    ...(context.roles.has(AgentRole.Designer) ? findDesignOrderGaps(items) : []),
  ];
  const parallel = findParallelSharedRules(items);
  const note = parallel.length
    ? `; note — shared rules in parallel tasks (one task should own the shared code, the other depend on it): ${summarizeItems(parallel)}`
    : '';
  return judgeProblems(
    problems,
    () => `${items.length} task(s): ${describeRoles(items)}; acyclic${note}`
  );
}

/** The contract operations the backlog implements, and what it claims that is not in the contract. */
function checkOperations(items: readonly BacklogItem[], upstream: Upstream): string[] {
  if (!upstream.contract) return [];
  const operations = new Set(upstream.contract.operations.map(describeOperation));
  const implemented = new Set(items.flatMap(item => item.operations ?? []));
  return [
    ...items.flatMap(item =>
      (item.operations ?? [])
        .filter(operation => !operations.has(operation))
        .map(operation => `${item.id}: ${operation} is not in the contract`)
    ),
    ...[...operations]
      .filter(operation => !implemented.has(operation))
      .map(operation => `${operation}: no task implements it`),
  ];
}

/** The backlog delivers the approved baseline: every use case, every contract operation, every rule relied on. */
export function checkBacklogCoverage(
  items: readonly BacklogItem[] | undefined,
  upstream: Upstream | undefined
): GateVerdict {
  if (!items?.length) return failProblems([NO_BACKLOG]);
  const spec = upstream?.specification;
  if (!upstream || !spec) return failProblems(['no approved specification to decompose']);
  const useCases = new Set(spec.useCases.map(useCase => useCase.id));
  const covered = new Set(items.flatMap(item => item.covers));
  const rules = new Set(items.flatMap(item => item.domainRules));
  const problems = [
    ...items.flatMap(item =>
      item.covers.filter(id => !useCases.has(id)).map(id => `${item.id}: covers unknown ${id}`)
    ),
    ...spec.useCases
      .filter(useCase => !covered.has(useCase.id))
      .map(useCase => `${useCase.id}: no task delivers it`),
    ...spec.useCases.flatMap(useCase =>
      useCase.rules
        .filter(rule => !rules.has(rule))
        .map(rule => `${rule} (${useCase.id}): no task carries it`)
    ),
    ...checkOperations(items, upstream),
  ];
  const operations = upstream.contract?.operations.length ?? 0;
  return judgeProblems(
    [...new Set(problems)],
    () =>
      `${useCases.size} use case(s), ${operations} operation(s) and ${rules.size} rule(s) delivered by ${items.length} task(s)`
  );
}
