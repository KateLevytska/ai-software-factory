// What an agent is told (thesis 2.3.2): the system prompt — its role, the knowledge the Context
// Builder selected, its output contract — and the task prompt with the task's specification, the
// approved artifacts, what QA and review look at, the person's decisions and the last feedback.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AgentRole, RunPurpose } from '../../../../../packages/contracts/src/index.ts';
import type { AgentRunRequest } from '../provider.ts';
import { describeSandboxRules, describeShellRules } from '../shell-policy.ts';
import { formatNumberedDiff } from './numbered-diff.ts';
import type { RoleDefinition } from './role-definitions.ts';
import type { ContextSource } from '../../context/context-source.ts';
import { describeTaskKinds } from '../../context/factory-knowledge.ts';

const isSkillManifest = (source: ContextSource): boolean =>
  source.content !== undefined && /skill-index\/SKILL\.md$/.test(source.file ?? '');
/** Knowledge the builder generated rather than read from a file: the code map of main. */
const isGeneratedKnowledge = (source: ContextSource): boolean =>
  !source.file && Boolean(source.content);

/** Where a knowledge source goes: reusable files first, then the manifest, then generated text. */
function rankKnowledge(source: ContextSource): number {
  if (isGeneratedKnowledge(source)) return 2;
  return isSkillManifest(source) ? 1 : 0;
}

/** One knowledge file as the prompt shows it, and whether every task of the role reads it. */
interface KnowledgeEntry {
  readonly stable: boolean;
  readonly text: string;
}
const KNOWLEDGE_SEPARATOR = '\n\n---\n\n';
const KNOWLEDGE_NOTE =
  "The Factory's Context Builder selected these files for this task (thesis 2.3.2). Follow them; they are the conventions your work is checked against. Review rules are included in full. Other projected auto rules are reminders: open the linked full reference for details and exceptions when needed.";
const TASK_KNOWLEDGE_NOTE =
  "The Factory's Context Builder selected these files for this task (thesis 2.3.2), besides the knowledge of your role above. Follow them as you follow that: they are the conventions your work is checked against.";

const describeOutputContract = (role: RoleDefinition): string =>
  `# Output contract\n\nEnd your work with exactly one \`\`\`json block that is valid against this JSON schema (io-contract.json#/output of your role). Nothing after it is read.\n\n${formatJson(role.outputSchema).join('\n')}`;

/** Roles that read the approved baseline as data. */
const BASELINE_READERS: ReadonlySet<AgentRole> = new Set([
  AgentRole.ProductAnalyst,
  AgentRole.SolutionArchitect,
]);
const AGENT_FILE = 'agent.md';
/** Roles that write or review the screens, which show the product's name. */
const SCREEN_ROLES: ReadonlySet<AgentRole> = new Set([
  AgentRole.FrontendAgent,
  AgentRole.FrontendReviewer,
]);

/** The approved brand's name for the screens: one constant holds it, nothing else spells it. */
function describeProductName(role: AgentRole, productName: string | undefined): readonly string[] {
  if (!productName || !SCREEN_ROLES.has(role)) return [];
  return [
    '',
    '## Product name (approved brand)',
    `${productName} — \`PRODUCT_CONFIG.identity.name\`, generated from product.variables.yaml (its one home); \`BRAND_CONFIG.productName\` reads it, and headers, footers, page titles and texts read that — never spell the name, not even in a config.`,
  ];
}
const ARTIFACT_LAYER = 'artifact';
/** Spaces of indentation in the JSON the prompts carry. */
const JSON_INDENT = 2;

const WHEN_UNDECIDED = [
  '## When you cannot decide',
  'A business question (who may do what, a business rule, the scope of a release, a text) that nobody answered is not yours to decide: stop and return status "needs_input" with a "questions" list (id Q-1…, text, options) in plain business words. Technical values — formats, lengths, patterns, passwords, sign-in security, sessions, form fields — are decided in the skill factory-defaults: use them and never ask about them; a technical case it does not cover you decide by the common standard and propose in "openQuestions" (the result has no "notes"). A check you are sure is wrong for your change: report it in "checkDefects" with evidence instead of working around it.',
];

/** Where a role works in the product repository and what it may reach. */
export interface RoleScope {
  /** Its layer root (frontend, backend, qa), when it has one. */
  readonly layer?: string;
  readonly writeRoots: readonly string[];
  readonly productUrls: readonly string[];
  readonly cwd?: string;
  readonly repositoryRoot?: string;
  readonly readRoots?: readonly string[];
  readonly qaProjects?: readonly string[];
  readonly preflightCommand?: string;
  /** Whether its commands run in the OS sandbox; without it inline code is refused (S-1). */
  readonly osSandbox?: boolean;
}

/** A section only when it has something to say. */
const includeWhen = (
  condition: boolean | undefined,
  lines: () => readonly string[]
): readonly string[] => (condition ? lines() : []);

const formatJson = (value: unknown): string[] => [
  '```json',
  JSON.stringify(value, null, JSON_INDENT),
  '```',
];

type PromptTask = AgentRunRequest['task'];

type Criterion = PromptTask['acceptanceCriteria'][number];

/** A criterion only the running product can show: QA verifies it (Task → acceptanceCriteria[].verifiedBy). */
const QA_VERIFIED = 'qa';
const QA_NOTE =
  ' [verifiedBy: qa — only the running product shows it: cover what unit tests can and report it "partial"; QA verifies the rest]';

/** A criterion with everything the result depends on, not only its text (run-3 review, case 78). */
const describeCriterion = (ac: Criterion): string =>
  `- ${ac.id}: ${ac.text}${ac.verifiedBy === QA_VERIFIED ? QA_NOTE : ''}`;

const describeCriteria = (task: PromptTask): string[] =>
  task.acceptanceCriteria.map(describeCriterion);

/** The analyst's UI brief of a screen (Task.ui): what the screen is; the stack's skills say how it looks. */
function describeUiBrief(task: PromptTask, heading: string): string[] {
  const { ui } = task;
  if (!ui) return [];
  return [
    '',
    heading,
    ...(ui.pattern ? [`- Page pattern: ${ui.pattern} (skill fe-ui-patterns)`] : []),
    `- Primary action (the only filled button): ${ui.primaryAction}`,
    `- Seen first: ${ui.emphasis.join('; ')}`,
    ...(ui.layout ? [`- Layout: ${ui.layout}`] : []),
    '- States:',
    ...ui.states.map(state => `  - ${state}`),
  ];
}

/** A task QA or review verifies: what it is, its AC and its rules. */
const describeVerifiedTask = (task: PromptTask): string[] => [
  `### ${task.id} · ${task.title} (${task.role})`,
  ...(task.description ? [task.description] : []),
  ...describeUiBrief(task, '#### Screen (UI brief)'),
  ...describeCriteria(task),
  `Domain rules: ${task.domainRules.join(', ') || '—'}`,
];

/** Decisions on the brand (`BRAND-primary`, `BRAND-logo` …): the designer and the theme task apply them. */
const BRAND_DECISION_PREFIX = 'BRAND-';
const THEME_KIND = /^Theme\b/;

const isBrandDecision = (decision: { readonly questionId: string }): boolean =>
  decision.questionId.startsWith(BRAND_DECISION_PREFIX);

/**
 * Who reads the owner's brand decisions: the designer, the architect (the cards' photos in the
 * contract's example), the frontend (colours in the theme, the owner's logo and photos), and
 * whoever writes or checks the look against the brand — the analyst's AC, the frontend reviewer
 * and QA (run-8: QA expected the designer's #f7f7f7 where the owner had chosen #f6f5f9).
 */
const BRAND_READERS: ReadonlySet<AgentRole> = new Set([
  AgentRole.Designer,
  AgentRole.SolutionArchitect,
  AgentRole.FrontendAgent,
  AgentRole.ProductAnalyst,
  AgentRole.FrontendReviewer,
  AgentRole.QaAgent,
]);
const readsBrand = (request: AgentRunRequest): boolean =>
  BRAND_READERS.has(request.role) || THEME_KIND.test(request.task.kind);

/** An ISO time to the minute: 2026-11-20T15:57. */
const MINUTE_PRECISION = 16;

export class AgentPrompt {
  private readonly factoryRoot: string;
  private readonly domain: string;

  constructor(options: { readonly factoryRoot: string; readonly domain: string }) {
    this.factoryRoot = options.factoryRoot;
    this.domain = options.domain;
  }

  /** The role's instructions, the selected knowledge files and the output contract. */
  buildSystemPrompt(request: AgentRunRequest, role: RoleDefinition): string {
    const knowledge = this.readKnowledge(request).map(entry => entry.text);
    return [
      `# Your role\n\n${role.body}`,
      `# Knowledge selected for this task\n\n${KNOWLEDGE_NOTE}\n\n${knowledge.join(KNOWLEDGE_SEPARATOR)}`,
      describeOutputContract(role),
    ].join('\n\n');
  }

  /**
   * The same prompt in two parts: what every task of the role reads (the role, its own skills, the
   * output contract) and what this task adds. The first is the session's system prompt, the same
   * text for every run of the role, so the provider reads it from its cache instead of writing it
   * again (run-12: half of the run's cost was writing prompts and context to the cache). The
   * second goes before the task in the first message.
   */
  buildPromptParts(
    request: AgentRunRequest,
    role: RoleDefinition
  ): { readonly stable: string; readonly perTask: string } {
    const knowledge = this.readKnowledge(request);
    const select = (stable: boolean): string =>
      knowledge
        .filter(entry => entry.stable === stable)
        .map(entry => entry.text)
        .join(KNOWLEDGE_SEPARATOR);
    const own = select(true);
    const selected = select(false);
    return {
      stable: [
        `# Your role\n\n${role.body}`,
        ...includeWhen(Boolean(own), () => [
          `# Knowledge of your role\n\n${KNOWLEDGE_NOTE}\n\n${own}`,
        ]),
        describeOutputContract(role),
      ].join('\n\n'),
      perTask: selected
        ? `# Knowledge selected for this task\n\n${TASK_KNOWLEDGE_NOTE}\n\n${selected}`
        : '',
    };
  }

  /** The knowledge files, once each, and the domain's invariants when the task touches a rule. */
  private readKnowledge(request: AgentRunRequest): KnowledgeEntry[] {
    const files = request.context.sources.filter(
      source => (source.file && !source.file.endsWith(AGENT_FILE)) || isGeneratedKnowledge(source)
    );
    const unique = [...new Map(files.map(source => [source.file ?? source.ref, source])).values()];
    // Keep task-varying manifests and generated knowledge (the code map) after the reusable prefix.
    unique.sort((first, second) => rankKnowledge(first) - rankKnowledge(second));
    const knowledge = unique.map(source => ({
      stable: Boolean(source.stable),
      text: `## ${source.ref} (${source.layer})${source.content !== undefined && source.file ? `\nFull reference (read only when needed): ${source.file}` : ''}\n\n${(source.content ?? readFileSync(source.file ?? '', 'utf8')).trim()}`,
    }));
    const invariants = join(this.factoryRoot, 'factory', 'domains', this.domain, 'invariants.md');
    const rules = [
      ...request.task.domainRules,
      ...request.related.flatMap(task => task.domainRules),
    ];
    const included = unique.some(source => source.file === invariants);
    if (rules.length && !included && existsSync(invariants))
      knowledge.push({
        stable: false,
        text: `## Domain invariants (domain)\n\n${readFileSync(invariants, 'utf8').trim()}`,
      });
    return knowledge;
  }

  /** The task itself: specification, AC, rules, approved artifacts, the material of QA and review, feedback. */
  buildTaskPrompt(request: AgentRunRequest, scope: RoleScope): string {
    return [
      ...this.describeTask(request, scope),
      ...this.describePreflight(scope.preflightCommand),
      ...this.describeTestMode(request),
      ...this.describeVerifiedTasks(request),
      ...includeWhen(Boolean(request.verificationEvidence?.length), () => [
        '',
        '## Owner test evidence for internal criteria (data)',
        'These owner results provide test references without opening product source. They do not replace black-box checks for externally observable behaviour; the Factory independently validates internal evidence.',
        ...formatJson(request.verificationEvidence),
      ]),
      ...this.describeBaseline(request),
      ...this.describeReviewedRun(request),
      ...this.describeDesignAudit(request),
      ...this.describeDecisions(request),
      ...this.describeOwnerNotes(request),
      ...includeWhen(Boolean(request.feedback), () => [
        '',
        '## Feedback from the previous attempt (fix exactly this)',
        request.feedback ?? '',
        '',
        'An item that starts with an id in square brackets is a finding of the report: list the ids you fixed in `fixed`.',
      ]),
      '',
      ...describeShellRules(request.role, scope.writeRoots.length === 0, scope.productUrls),
      ...describeSandboxRules(scope.osSandbox !== false),
      '',
      ...WHEN_UNDECIDED,
    ].join('\n');
  }

  /**
   * The prompt of a rework that continues the agent's own session (run-4, case 7): the task, the
   * context and the earlier work are in the conversation already; only what is new is sent.
   */
  buildResumePrompt(request: AgentRunRequest, preflightCommand?: string): string {
    const { task } = request;
    return [
      `# Task ${task.id} · attempt ${request.attempt}, run ${request.runId}`,
      ...this.describeResumedWork(request),
      ...this.describePreflight(preflightCommand),
      ...this.describeOwnerNotes(request),
      ...includeWhen(Boolean(request.feedback), () => [
        '',
        '## Feedback from the previous attempt (fix exactly this)',
        request.feedback ?? '',
        '',
        'An item that starts with an id in square brackets is a finding of the report: list the ids you fixed in `fixed`.',
      ]),
      '',
      `Finish as before with exactly one \`\`\`json block valid against your output contract, with "taskId": "${task.id}" and "runId": "${request.runId}".`,
    ].join('\n');
  }

  /** What a resumed run does with its own earlier work: rework, re-review, or test again (run-6). */
  private describeResumedWork(request: AgentRunRequest): readonly string[] {
    const purpose = request.purpose ?? RunPurpose.Task;
    if (purpose === RunPurpose.Review || purpose === RunPurpose.QaReview)
      return [
        'You continue your own review of this task: what you read and reported before is in this conversation. Verify your previous findings in what changed since then; do not review the task again.',
        ...this.describeReviewedRun(request),
      ];
    if (purpose === RunPurpose.Qa)
      return [
        'You continue your own QA of this task: your specs, what you learned of the running product and the defects you reported are in this conversation and in `qa/`. Do not start over or explore. After a fix of your defects: re-run their tests (they decide the verdict) and the existing suite once, unchanged. After a review of your tests: change only what it asks. Keep the tests that pass.',
        ...this.describeVerifiedTasks(request),
      ];
    return [
      'You continue your own work on this task: what you read and wrote before is in this conversation, and your branch holds your earlier commits. Read again only what the feedback points at.',
      '',
      'Run the checks of your layer again before you finish.',
    ];
  }

  /** Test mode (FE-DATA-07): the backend is not ready, the frontend runs on contract mocks it writes. */
  private describeTestMode(request: AgentRunRequest): readonly string[] {
    const pending = request.testMode?.pendingBackend ?? [];
    if (!pending.length) return [];
    return [
      '',
      '## Test mode: the backend is not ready',
      'These backend tasks your task needs are not done yet:',
      ...pending.map(
        task =>
          `- ${task.id} ${task.title}${task.operations.length ? ` (${task.operations.join(', ')})` : ''}`
      ),
      'Build the screens and services against the real endpoints of the contract, and make them work on mocks of the contract (skill fe-contract-mocks, FE-DATA-07): typed mock responses in `src/mocks/`, the mock interceptor, the `mock` configuration. Check the screens with `npm run start:mock`, and say in your summary which operations are mocked.',
    ];
  }

  private describePreflight(command: string | undefined): readonly string[] {
    if (!command) return [];
    return [
      '',
      '## Check your candidate before handing it back',
      'Use targeted checks while editing. For the final check, send your complete candidate result JSON to the command below on stdin (a quoted heredoc is allowed). It runs the same automatic gates as the Factory, including per-file coverage, traceability and scope. Fix failures before finishing. It does not approve or change task state; the Factory validates independently. Do not add the candidate JSON as a product file.',
      '```sh',
      `${command} <<'FACTORY_RESULT'`,
      '<your complete result JSON>',
      'FACTORY_RESULT',
      '```',
    ];
  }

  private describeTask(request: AgentRunRequest, scope: RoleScope): string[] {
    const { task } = request;
    const layer = scope.layer ? ` Your layer root is \`${scope.layer}/\`.` : '';
    const writes = scope.writeRoots.length
      ? scope.writeRoots.map(root => `\`${root}/\``).join(', ')
      : 'nowhere (read-only role)';
    return [
      `# Task ${task.id} · ${task.title}`,
      `Kind of work: ${describeTaskKinds(task)}. Attempt ${request.attempt}, run ${request.runId}.`,
      `Use "taskId": "${task.id}" and "runId": "${request.runId}" in your result.`,
      ...includeWhen(Boolean(task.description), () => [
        '',
        '## What and why',
        task.description ?? '',
      ]),
      ...includeWhen(Boolean(task.covers?.length), () => [
        '',
        `Delivers use cases: ${(task.covers ?? []).join(', ')} (see the approved specification).`,
      ]),
      ...includeWhen(Boolean(task.operations?.length), () => [
        '',
        `Implements contract operations: ${(task.operations ?? []).join(', ')}.`,
      ]),
      `Product repository: ${scope.repositoryRoot ?? '(the current directory)'}.${layer} Current directory: ${scope.cwd ?? scope.repositoryRoot ?? '(product repository)'}. You may change files only under: ${writes}. Report changedFiles and findings relative to the product repository, not the layer. The repository root has no package.json: each layer (frontend/, backend/, qa/) has its own, and its commands run from that layer's folder.`,
      ...(scope.readRoots
        ? [
            `You may read the whole product repository (the other layers' code and tests, docs/product with the specification and the backlog) and the references below; change only your layer. Use absolute paths for references outside your current directory. For git diff/show of your work use -- . from the layer.`,
            ...scope.readRoots.map(path => `- ${path}`),
          ]
        : []),
      '',
      ...(scope.qaProjects
        ? [
            `Applicable Playwright projects: ${scope.qaProjects.join(', ')}. Run the existing regression tests of these projects; do not launch other projects.`,
          ]
        : []),
      ...describeUiBrief(task, '## Screen (UI brief of the analyst: what this screen is)'),
      '## Acceptance criteria',
      ...describeCriteria(task),
      ...includeWhen(task.domainRules.length > 0, () => [
        '',
        `## Domain rules this task touches\n\n${task.domainRules.join(', ')} (their text is in your system prompt)`,
      ]),
      ...includeWhen(task.dependsOn.length > 0, () => [
        '',
        `## Done before this task\n\n${task.dependsOn.join(', ')}`,
      ]),
      ...this.describeArtifacts(request, scope),
    ];
  }

  private describeArtifacts(request: AgentRunRequest, scope: RoleScope): readonly string[] {
    const artifacts = request.context.sources
      .filter(source => source.layer === ARTIFACT_LAYER)
      .map(source => source.ref.split('@'))
      .map(
        ([path, version]) =>
          `- ${scope.repositoryRoot ? join(scope.repositoryRoot, path ?? '') : path} (version ${version})`
      );
    return includeWhen(artifacts.length > 0, () => [
      '',
      '## Approved artifacts in the repository (read what you need)',
      ...artifacts,
    ]);
  }

  private describeVerifiedTasks(request: AgentRunRequest): readonly string[] {
    return includeWhen(request.related.length > 0, () => [
      '',
      request.role === AgentRole.Designer
        ? '## Screens you design (their UI brief)'
        : '## Tasks you verify',
      ...request.related.flatMap(describeVerifiedTask),
    ]);
  }

  private describeBaseline(request: AgentRunRequest): readonly string[] {
    const { productName, ...upstream } = request.upstream ?? {};
    const reads = Object.keys(upstream).length > 0 && BASELINE_READERS.has(request.role);
    return [
      ...includeWhen(reads, () => ['', '## Approved baseline (data)', ...formatJson(upstream)]),
      ...describeProductName(request.role, productName),
    ];
  }

  private describeReviewedRun(request: AgentRunRequest): readonly string[] {
    const reviewed = request.reviewOf?.result;
    if (!reviewed) return [];
    return [
      '',
      `## Run under review: ${reviewed.runId}`,
      'Its structured result (changed files, AC trace, rules); read the changed files themselves:',
      ...formatJson(reviewed),
      ...this.describeNumberedDiff(request),
      ...this.describePreviousReview(request),
    ];
  }

  /** The task's diff with the numbers of the lines after the change: a finding's `line` is one of them. */
  private describeNumberedDiff(request: AgentRunRequest): readonly string[] {
    const diff = request.reviewOf?.diff;
    return includeWhen(Boolean(diff?.length), () => [
      '',
      "## The task's diff against main, numbered",
      "The number before a line is its line in the file after the change; a removed line has none. A finding's `line` is one of these numbers, copied, never counted. For a line outside the diff, take its number from `grep -n` on the file.",
      '```diff',
      ...formatNumberedDiff(diff ?? []),
      '```',
    ]);
  }

  /** Design review: the screenshots to look at and the texts the Factory measured too faint (run-6). */
  private describeDesignAudit(request: AgentRunRequest): readonly string[] {
    const audit = request.designAudit;
    if (!audit) return [];
    return [
      '',
      '## Screens of the running product (design review)',
      'Open each screenshot with Read and judge it with your design-review checklist. Every text below its contrast is a blocking finding already (rule DESIGN-CONTRAST): name the surface and the brand colour that fixes it.',
      ...audit.shots.map(
        shot => `- ${shot.screen} · ${shot.theme} · ${shot.width}px: ${shot.file}`
      ),
      ...includeWhen(audit.contrast.length > 0, () => [
        '',
        'Texts below their contrast (measured):',
        ...formatJson(audit.contrast),
      ]),
      ...includeWhen(audit.errors.length > 0, () => [
        '',
        'Not measured (judge these screens from the code and say so):',
        ...audit.errors.map(error => `- ${error}`),
      ]),
      ...includeWhen(Boolean(audit.unusedComponents?.length), () => [
        '',
        'Components of the mockup no template uses (compared by the Factory): look at each first and name every one this task should have built (FE-UI-05) in this round; one another task of the same screen builds is no finding of this task.',
        ...(audit.unusedComponents ?? []).map(line => `- ${line}`),
      ]),
    ];
  }

  /** A re-review: what the last review asked for, and from which revision the change is new. */
  private describePreviousReview(request: AgentRunRequest): readonly string[] {
    const previous = request.reviewOf?.previous;
    if (!previous) return [];
    const since = previous.revision
      ? ` (\`git diff ${previous.revision}\` shows what changed since)`
      : '';
    // A fix shows parts of a screen the previous screenshots did not: they are new, not missed.
    const unseen =
      request.purpose === RunPurpose.DesignReview
        ? ', or the previous screenshots did not show that part of the screen (origin unseen)'
        : '';
    return [
      '',
      `## Your previous review: ${previous.runId}`,
      `It asked for the changes below. You verify the fix, you do not review the task again: check each one, minor included — fixed, or still open (report it again with its severity). One you do not report again counts as fixed and leaves the task's report. Read only what changed since that review${since}; a problem there is a finding only when the fix brought it (origin rework) or main did (origin main)${unseen}. What you reviewed before is not reviewed again. Everything fixed → approve. Keep an unresolved serious finding for a human decision when the rework limit is exhausted; never downgrade it.`,
      ...formatJson(previous.findings),
    ];
  }

  /** What the person said about this task: every agent of the task reads it (run-4, case 37). */
  private describeOwnerNotes(request: AgentRunRequest): readonly string[] {
    const notes = request.ownerNotes ?? [];
    return includeWhen(notes.length > 0, () => [
      '',
      `## What the product owner said about ${request.task.id} (binding; read it before you judge or change anything)`,
      ...notes.map(
        note =>
          `- ${note.ts.slice(0, MINUTE_PRECISION)} · ${note.kind} in ${note.state}: ${note.text}`
      ),
    ]);
  }

  private describeDecisions(request: AgentRunRequest): readonly string[] {
    const decisions = (request.decisions ?? []).filter(
      decision => !isBrandDecision(decision) || readsBrand(request)
    );
    return includeWhen(decisions.length > 0, () => [
      '',
      '## Decisions of the product owner (binding; never decide these differently)',
      ...decisions.map(
        decision =>
          `- ${decision.taskId} ${decision.questionId}: ${decision.question}\n  → ${decision.answer}`
      ),
    ]);
  }
}
