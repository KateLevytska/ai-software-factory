// Deterministic stand-in for a real agent: same events, same result shape,
// zero tokens spent. Lets the orchestrator, REWORK routing, approvals and the
// console be exercised before any LLM is wired in (thesis 3.8: component tests).
import {
  AgentRole,
  ProviderKind,
  RunPurpose,
  type AgentPromptTexts,
} from '../../../../packages/contracts/src/index.ts';
import { AgentStatus, ProgressType } from './agent-values.ts';
import { buildEmptyResult, buildManualScenario } from './fake/fake-results.ts';
import { FakeRun } from './fake/fake-run.ts';
import { AbortedError, type FakeProviderOptions, type FakeScenario } from './fake/fake-scenario.ts';
import type { AgentProgress, AgentProvider, AgentResult, AgentRunRequest } from './provider.ts';

export { AbortedError, type FakeProviderOptions, type FakeScenario } from './fake/fake-scenario.ts';

/** The estimate of tokens the real runtime uses too: characters / 4. */
const CHARACTERS_PER_TOKEN = 4;
/** A task a person added (no scenario of its own). */
const HUMAN = 'human';
/** The scenario of QA verifying a task in TESTING: `<task id>:qa`. */
const QA_SCENARIO_SUFFIX = ':qa';

export const isAbort = (error: unknown): boolean => error instanceof AbortedError;

/** TESTING: the QA agent verifies one task (its task is a view of the verified one). */
const isVerifying = (request: AgentRunRequest): boolean =>
  request.role === AgentRole.QaAgent && request.task.verifies?.[0] === request.task.id;

/** Plain passing tests of one QA file, when the verified task has no QA scenario. */
function buildVerificationScenario(task: AgentRunRequest['task']): FakeScenario {
  const qaFile = `qa/api/${task.id.toLowerCase()}.spec.ts`;
  return {
    files: [{ path: qaFile }],
    qaTests: { [task.id]: [qaFile] },
    trace: { 'AC-1': { code: [], tests: [qaFile] } },
    rules: Object.fromEntries(task.domainRules.map(rule => [rule, [qaFile]])),
  };
}

export class FakeProvider implements AgentProvider {
  readonly kind = ProviderKind.Fake;
  readonly model: string;
  private readonly options: FakeProviderOptions;
  /** QA verifications so far per task (TESTING): scripted defects are counted by them. */
  private readonly verifications = new Map<string, number>();

  constructor(options: FakeProviderOptions) {
    this.options = options;
    this.model = options.model;
  }

  /** A short stand-in of the real prompt: the role, its skills, the task and its feedback. */
  previewPrompt(request: AgentRunRequest): AgentPromptTexts {
    return {
      system: `# Your role\n\n${request.role}\n\n# Skills\n\n${request.context.skills.join('\n')}`,
      task: [
        `# Task ${request.task.id}: ${request.task.title}`,
        ...request.task.acceptanceCriteria.map(ac => `- ${ac.id}: ${ac.text}`),
        ...(request.feedback ? ['', '# Feedback', request.feedback] : []),
      ].join('\n'),
    };
  }

  async run(
    request: AgentRunRequest,
    emit: (progress: AgentProgress) => void,
    signal: AbortSignal
  ): Promise<AgentResult> {
    const prompt = request.promptOverride ?? this.previewPrompt(request);
    emit({
      type: ProgressType.PromptBuilt,
      systemTokens: Math.ceil(prompt.system.length / CHARACTERS_PER_TOKEN),
      taskTokens: Math.ceil(prompt.task.length / CHARACTERS_PER_TOKEN),
      prompt,
    });
    const attempt = isVerifying(request)
      ? this.countVerification(request.task.id)
      : request.attempt;
    const base = this.findScenario(request);
    const scenario: FakeScenario = { ...base, ...(base.attempts?.[attempt] ?? {}) };
    if (scenario.providerError)
      return buildEmptyResult(request, AgentStatus.Failed, scenario.providerError);
    if (scenario.environmentProblem)
      return {
        ...buildEmptyResult(
          request,
          AgentStatus.Failed,
          'Not verified: the environment stopped QA.'
        ),
        environmentProblem: scenario.environmentProblem,
      };
    const run = new FakeRun({
      request,
      scenario,
      attempt,
      emit,
      signal,
      stepMs: this.options.stepMs,
    });
    if (request.reviewOf) return run.review(this.findReviewScript(request));
    return run.work();
  }

  /** The verdicts scripted for the reviewed task: of its code, or of its screens. */
  private findReviewScript(request: AgentRunRequest): FakeScenario['reviews'] {
    const reviewed = request.reviewOf
      ? this.options.scenarios[request.reviewOf.task.id]
      : undefined;
    return request.purpose === RunPurpose.DesignReview
      ? reviewed?.designReviews
      : reviewed?.reviews;
  }

  private countVerification(taskId: string): number {
    const verification = (this.verifications.get(taskId) ?? 0) + 1;
    this.verifications.set(taskId, verification);
    return verification;
  }

  private findScenario(request: AgentRunRequest): FakeScenario {
    const { task } = request;
    const { scenarios } = this.options;
    if (isVerifying(request))
      return scenarios[`${task.id}${QA_SCENARIO_SUFFIX}`] ?? buildVerificationScenario(task);
    return (
      scenarios[task.id] ?? (task.createdBy === HUMAN ? buildManualScenario(task) : { files: [] })
    );
  }
}
