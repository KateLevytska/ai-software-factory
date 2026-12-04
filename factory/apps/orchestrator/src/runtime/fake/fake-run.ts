// One run of the fake agent: it "loads" its skills, looks around, writes or fixes its files,
// runs its self-checks and reports — or hands back, asks, fails or reviews, as its scenario says.
import {
  AgentRole,
  GateOutcome,
  type TokenUsage,
} from '../../../../../packages/contracts/src/index.ts';
import {
  AgentStatus,
  FileChange,
  ProgressType,
  ReviewVerdict,
  VerificationOutcome,
} from '../agent-values.ts';
import type { AgentProgress, AgentResult, AgentRunRequest, ChangedFile } from '../provider.ts';
import {
  DEFAULT_FIRST_LOOK,
  EXECUTOR_REVIEW_SELF_CHECKS,
  FIRST_LOOK,
  QA_REVIEW_SELF_CHECKS,
  SELF_CHECKS,
  TURN_OUTPUT,
  TURN_USAGE,
} from './fake-provider.config.ts';
import {
  buildEmptyResult,
  copyArtifacts,
  describeWork,
  judgeVerifiedTasks,
  traceCriteria,
  traceNothing,
} from './fake-results.ts';
import { AbortedError, type FakeScenario } from './fake-scenario.ts';

type ScenarioFile = FakeScenario['files'][number];

/** The first handback attempt when the scenario names none. */
const FIRST_ATTEMPT = 1;
const SOURCE_FILE = '.ts';
const SCAFFOLD = '$SCAFFOLD';

/** Waits `ms`, or rejects when the run is aborted. */
function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new AbortedError('aborted'));
    if (ms === 0) return resolve();
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => (clearTimeout(timer), reject(new AbortedError('aborted'))),
      { once: true }
    );
    return undefined;
  });
}

export interface FakeRunSetup {
  readonly request: AgentRunRequest;
  readonly scenario: FakeScenario;
  /** The attempt the scenario's per-attempt fields are chosen by (QA in TESTING counts its verifications). */
  readonly attempt: number;
  readonly emit: (progress: AgentProgress) => void;
  readonly signal: AbortSignal;
  readonly stepMs: number;
}

export class FakeRun {
  private readonly setup: FakeRunSetup;
  private turn = 0;

  constructor(setup: FakeRunSetup) {
    this.setup = setup;
  }

  private get request(): AgentRunRequest {
    return this.setup.request;
  }

  private get scenario(): FakeScenario {
    return this.setup.scenario;
  }

  /** The files the agent writes; an analyst's or architect's are its artifacts. */
  private get files(): readonly ScenarioFile[] {
    const { files, artifacts } = this.scenario;
    return files.length ? files : (artifacts ?? []).map(ref => ({ path: ref.path }));
  }

  /** The agent's work up to its result. */
  async work(): Promise<AgentResult> {
    await this.start();
    if (this.request.feedback) await this.fixFeedback(this.request.feedback);
    else await this.writeFiles();
    if (this.isHandingBack()) return this.handBack();
    if (this.scenario.asks && this.scenario.questions?.length) return this.ask();
    return this.complete();
  }

  /** review-agent: reads the reviewed changes and returns the verdict scripted for that attempt. */
  async review(scripted: FakeScenario['reviews']): Promise<AgentResult> {
    const subject = this.request.reviewOf;
    if (!subject) throw new Error(`${this.request.role} run without reviewOf`);
    await this.start();
    for (const file of subject.result.changedFiles) {
      this.callTool('Read', file.path);
      await this.think(TURN_OUTPUT.readReviewed);
    }
    const review = scripted?.[subject.task.attempt] ?? {
      verdict: ReviewVerdict.Approve,
      findings: [],
    };
    this.countTurn(TURN_OUTPUT.verdict);
    const verdict = review.verdict === ReviewVerdict.Approve ? 'Approved' : 'Changes requested';
    return {
      ...buildEmptyResult(
        this.request,
        AgentStatus.Completed,
        `${verdict} ${subject.task.id}: ${review.findings.length} finding(s)`
      ),
      review: { ...review, checked: subject.task.acceptanceCriteria.map(ac => ac.id) },
      skillsUsed: [...this.request.context.skills],
    };
  }

  /** The skills of the context, then the first turn. */
  private async start(): Promise<void> {
    for (const skill of this.request.context.skills)
      this.setup.emit({ type: ProgressType.SkillLoaded, skill });
    await this.think(TURN_OUTPUT.start);
  }

  /** One turn of the model, then the time it takes. */
  private async think(outputTokens: number): Promise<void> {
    this.countTurn(outputTokens);
    await sleep(this.setup.stepMs, this.setup.signal);
  }

  /** The tokens of one turn of the model. */
  private countTurn(outputTokens: number): void {
    this.turn += 1;
    const contextTokens = this.request.context.totalTokens;
    const delta: TokenUsage = {
      input: TURN_USAGE.input,
      output: outputTokens,
      cacheRead: contextTokens + this.turn * TURN_USAGE.cacheReadPerTurn,
      cacheWrite: this.turn === 1 ? contextTokens : TURN_USAGE.cacheWriteAfterFirst,
    };
    this.setup.emit({ type: ProgressType.Usage, delta, turn: this.turn });
  }

  private callTool(tool: string, input: string): void {
    this.setup.emit({ type: ProgressType.ToolCall, tool, input });
  }

  /** REWORK: fix exactly what the diagnostics report. */
  private async fixFeedback(feedback: string): Promise<void> {
    this.callTool('Read', `quality feedback: ${feedback}`);
    await this.think(TURN_OUTPUT.readFeedback);
    const target = this.files.find(file => file.path.endsWith(SOURCE_FILE)) ?? this.files[0];
    if (!target) return;
    this.callTool('Edit', target.path);
    this.setup.emit({
      type: ProgressType.FileChanged,
      path: target.path,
      change: FileChange.Modified,
    });
    await this.think(TURN_OUTPUT.fix);
  }

  private async writeFiles(): Promise<void> {
    this.callTool('Glob', FIRST_LOOK[this.request.role] ?? DEFAULT_FIRST_LOOK);
    await this.think(TURN_OUTPUT.look);
    for (const file of this.files) {
      this.writeFile(file);
      await this.think(TURN_OUTPUT.writeFile);
    }
  }

  /** A file from its template (the stack's scaffold) or written by hand. */
  private writeFile(file: ScenarioFile): void {
    const { emit } = this.setup;
    if (!file.template) {
      this.callTool('Write', file.path);
      emit({ type: ProgressType.FileChanged, path: file.path, change: FileChange.Added });
      return;
    }
    this.callTool('Bash', `${SCAFFOLD} ${file.template} …`);
    emit({
      type: ProgressType.FileChanged,
      path: file.path,
      change: FileChange.Added,
      scaffoldedBy: file.template,
    });
  }

  private isHandingBack(): boolean {
    const { handback, handbackAttempts = [FIRST_ATTEMPT] } = this.scenario;
    return Boolean(handback) && handbackAttempts.includes(this.request.attempt);
  }

  private handBack(): AgentResult {
    const handback = this.scenario.handback;
    this.countTurn(TURN_OUTPUT.handBack);
    return {
      ...buildEmptyResult(this.request, AgentStatus.NeedsRework, handback?.reason ?? ''),
      acTrace: traceNothing(this.request),
      skillsUsed: [...this.request.context.skills],
      ...(handback ? { handback: [handback] } : {}),
    };
  }

  private ask(): AgentResult {
    const questions = this.scenario.questions ?? [];
    this.countTurn(TURN_OUTPUT.ask);
    return {
      ...buildEmptyResult(
        this.request,
        AgentStatus.NeedsInput,
        `Needs ${questions.length} answer(s) before going on`
      ),
      questions,
    };
  }

  /** The role's own checks (never trusted: the Quality Service runs the gates again). */
  private async runSelfChecks(): Promise<AgentResult['selfCheck']> {
    const checks = SELF_CHECKS[this.request.role] ?? SELF_CHECKS[AgentRole.FrontendAgent] ?? [];
    const results: { gate: string; outcome: GateOutcome }[] = [];
    for (const [gate, command] of checks) {
      this.callTool('Bash', command);
      results.push({ gate, outcome: GateOutcome.Pass });
      await this.think(TURN_OUTPUT.selfCheck);
    }
    return results;
  }

  private async complete(): Promise<AgentResult> {
    const { request, scenario } = this;
    const selfCheck = await this.runSelfChecks();
    const changedFiles: ChangedFile[] = this.files.map(file => ({
      path: file.path,
      change: request.feedback ? FileChange.Modified : FileChange.Added,
      ...(file.template ? { scaffoldedBy: file.template } : {}),
    }));
    const qa =
      request.role === AgentRole.QaAgent
        ? judgeVerifiedTasks(scenario, request.related, this.setup.attempt)
        : {};
    const reviewChecks = verifiedWithTests(qa)
      ? describeReviewChecks(QA_REVIEW_SELF_CHECKS, 'qa-review-standard')
      : describeReviewChecks(EXECUTOR_REVIEW_SELF_CHECKS[request.role] ?? [], 'its checklists');
    return {
      ...buildEmptyResult(request, AgentStatus.Completed, describeWork(request, scenario)),
      ...qa,
      ...copyArtifacts(scenario),
      changedFiles,
      acTrace: traceCriteria(request, scenario),
      domainRules: request.task.domainRules.map(ruleId => ({
        ruleId,
        where: scenario.rules?.[ruleId] ?? [],
      })),
      skillsUsed: [...request.context.skills],
      selfCheck: [...selfCheck, ...reviewChecks],
    };
  }
}

/** A QA run that verified a criterion with a test (passed or failed), not only deferred ones. */
function verifiedWithTests(qa: Partial<Pick<AgentResult, 'verified'>>): boolean {
  return (qa.verified ?? []).some(
    entry =>
      entry.outcome === VerificationOutcome.Passed || entry.outcome === VerificationOutcome.Failed
  );
}

function describeReviewChecks(
  checks: readonly (readonly [string, string])[],
  standard: string
): AgentResult['selfCheck'] {
  return checks.map(([gate, detail]) => ({
    gate,
    outcome: GateOutcome.Pass,
    detail: `Checked against ${standard}: ${detail}.`,
  }));
}
