// Real Agent Runtime (thesis 3.3): each run is one Claude Agent SDK session in
// the product repository. The session gets the role's instructions and the
// knowledge the Context Builder selected as its system prompt, the task as its
// prompt, file and shell tools limited to the role's part of the repository,
// and must end with the role's structured result (io-contract.json#/output).
// Everything the session does is reported as the same progress events the fake
// provider emits, so the orchestrator, the gates and the console do not change.
//
// Access: `api` uses ANTHROPIC_API_KEY (billed per token, exact cost per run);
// `subscription` removes the key from the session's environment so the SDK
// falls back to the Claude Code login on this machine.
//
// The parts: claude/role-definitions (agent.md), claude/agent-prompt (what the agent is told),
// claude/session-hooks (policy, Factory Node, lint on save), claude/session-transcript (SDK
// messages → progress events), shell-policy (what a tool call may do).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { findPreflightStack, prepareTaskPreflight } from '../quality/task-preflight.ts';
import { estimateTokens } from '../context/context-source.ts';
import { buildRoleAccess, type RoleAccess } from './claude/role-access.ts';
import {
  AgentRole,
  Effort,
  PREFLIGHT_PLACEHOLDER,
  ProviderKind,
  RunPurpose,
  type AgentPromptTexts,
} from '../../../../packages/contracts/src/index.ts';
import { AgentPrompt } from './claude/agent-prompt.ts';
import { RoleDefinitions, type RoleDefinition } from './claude/role-definitions.ts';
import { loadSdkQuery, type QueryFn, type SdkMessage, type SdkOptions } from './claude/sdk.ts';
import { SessionHooks } from './claude/session-hooks.ts';
import { SessionTranscript } from './claude/session-transcript.ts';
import { AbortedError } from './fake-provider.ts';
import {
  normalizeResult,
  type AgentProgress,
  type AgentProvider,
  type AgentResult,
  type AgentRunRequest,
} from './provider.ts';
import { createToolPolicy } from './shell-policy.ts';
import { pickSessionEnv } from './claude/session-env.ts';
import { ProgressType, AgentStatus } from './agent-values.ts';

export { normalizeResult };
export type { QueryFn, SdkMessage, SdkOptions } from './claude/sdk.ts';
export {
  POLICY,
  findNetworkRefusal,
  describeShellRules,
  describeSandboxRules,
  splitShellWords,
  createToolPolicy,
  stripQuotedText,
  prependFactoryNode,
  removeHeredocs,
} from './shell-policy.ts';

export interface ClaudeProviderOptions {
  readonly kind: ProviderKind.Api | ProviderKind.Subscription;
  readonly factoryRoot: string;
  /** Domain package id (its invariants go to every run that touches a rule). */
  readonly domain: string;
  /** Product repository the agents work in (their working directory). */
  readonly workspaceRoot: string;
  /** Repository-relative roots each role may write to (stack root, validation.yaml → scope.roots). */
  readonly writeRoots: Readonly<Partial<Record<AgentRole, readonly string[]>>>;
  /** Format and lint-fix every file an agent saves (default on; FACTORY_LINT_ON_SAVE=off disables). */
  readonly lintOnSave?: boolean;
  /**
   * The role's own part of the prompt as the session's system prompt, the same for every run of
   * the role, so the provider reads it from its cache; the task's part leads the first message
   * (default on; FACTORY_PROMPT_CACHE=off sends the whole prompt as one system prompt again).
   */
  readonly promptCache?: boolean;
  /**
   * The OS sandbox around an agent's commands (default on; FACTORY_SANDBOX=off disables it when the
   * machine cannot run it). The Factory's own tool policy guards every call either way.
   */
  readonly sandbox?: boolean;
  /** Stack root of each executor role (frontend, backend, qa), shown to the agent. */
  readonly layerRoots: Readonly<Partial<Record<AgentRole, string>>>;
  /** Cost ceiling of one run in USD (the orchestrator enforces it too). */
  readonly maxRunCostUsd: number;
  /** Model per role from the environment (FACTORY_MODEL, FACTORY_MODEL_<ROLE>); agent.md decides otherwise. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** Tests inject a scripted session instead of the SDK. */
  readonly query?: QueryFn;
}

/**
 * Tools no role gets: the network, sub-agents outside the orchestrator, publishing, installing.
 * curl and wget are not here: the PreToolUse policy lets QA call the running product and nothing
 * else (run-3, case 26); a deny here would win over it and refuse even $API_URL (run-4, case 26).
 */
const DISALLOWED_TOOLS = [
  'WebFetch',
  'WebSearch',
  'Task',
  'Agent',
  'Bash(git push:*)',
  'Bash(npm install:*)',
  'Bash(npm i:*)',
  'Bash(npm uninstall:*)',
];
/** A pinned id, never an alias: an alias may move to another model in the middle of the experiment. */
const DEFAULT_MODEL = 'claude-sonnet-5-5';
/** Runs that review work: their re-reviews may run on agent.md → reReviewModel. */
const REVIEW_PURPOSES: ReadonlySet<RunPurpose> = new Set([
  RunPurpose.Review,
  RunPurpose.QaReview,
  RunPurpose.DesignReview,
]);
const API_KEY = 'ANTHROPIC_API_KEY';
/** Claude Code's auto memory (~/.claude/projects/…/memory/MEMORY.md); '1' turns it off. */
const AUTO_MEMORY_SWITCH = 'CLAUDE_CODE_DISABLE_AUTO_MEMORY';
const DISABLED = '1';
/** Scripts of a stack profile an agent runs with node (stack.yaml → commands.scaffold, checkConventions). */

/** How much of a failure the run's summary and the missing result keep. */
const SUMMARY_LENGTH = 1000;
const TAIL_LENGTH = 300;
const JSON_BLOCK = /```json\s*\n([\s\S]*?)```/g;

/** The last ```json block of the agent's text, or the whole text. */
function extractJson(text: string): unknown {
  const blocks = [...text.matchAll(JSON_BLOCK)];
  const candidate = blocks.length ? (blocks[blocks.length - 1]?.[1] ?? '') : text.trim();
  return JSON.parse(candidate);
}

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** The type of the SDK messages in which the agent itself speaks. */
const ASSISTANT_MESSAGE = 'assistant';
/**
 * The type of the session's last message. The run is over once it arrives: reading on would wait
 * for the CLI process to exit, which a process it left behind can hold open (run-12: F-02's session
 * gave its result at 11:46 and the run hung for over 10 minutes, holding a frontend slot).
 */
const RESULT_MESSAGE = 'result';

const endsSession = (message: SdkMessage): boolean => message.type === RESULT_MESSAGE;

/** What one SDK session of a run is built from. */
interface SessionSpec {
  readonly request: AgentRunRequest;
  readonly role: RoleDefinition;
  readonly root: string;
  readonly writes: boolean;
  readonly abortController: AbortController;
  readonly access: RoleAccess;
  readonly preflightCommand?: string;
}

/** Where the messages and the progress of a session go. */
interface SessionSink {
  readonly transcript: SessionTranscript;
  readonly emit: (progress: AgentProgress) => void;
}

export class ClaudeAgentProvider implements AgentProvider {
  readonly kind: ProviderKind.Api | ProviderKind.Subscription;
  readonly model: string;
  private readonly options: ClaudeProviderOptions;
  private readonly roles: RoleDefinitions;
  private readonly prompts: AgentPrompt;

  constructor(options: ClaudeProviderOptions) {
    const env = options.env ?? process.env;
    if (options.kind === ProviderKind.Api && !env[API_KEY])
      throw new Error(`FACTORY_PROVIDER=api needs ${API_KEY} (console.anthropic.com → API keys)`);
    if (!existsSync(options.workspaceRoot))
      throw new Error(
        `workspace ${options.workspaceRoot} does not exist: run \`npm run workspace:init\` first`
      );
    this.options = options;
    this.kind = options.kind;
    this.model = env['FACTORY_MODEL'] ?? DEFAULT_MODEL;
    this.roles = new RoleDefinitions({
      factoryRoot: options.factoryRoot,
      env,
      defaultModel: this.model,
    });
    this.prompts = new AgentPrompt({ factoryRoot: options.factoryRoot, domain: options.domain });
  }

  /** The role's model for a run; a re-review (it only checks earlier findings) may take another. */
  chooseModel(role: AgentRole, purpose?: RunPurpose, reReview = false): string {
    const definition = this.roles.findRole(role);
    const first = purpose === RunPurpose.DesignReview ? definition.reviewModel : definition.model;
    const reviewing = purpose !== undefined && REVIEW_PURPOSES.has(purpose);
    return reReview && reviewing ? (definition.reReviewModel ?? first) : first;
  }

  chooseEffort(role: AgentRole): Effort {
    return this.roles.findRole(role).effort;
  }

  /**
   * The prompt a run of the request would get (Agent lab), without running it or preparing its
   * preflight: the task check command is PREFLIGHT_PLACEHOLDER.
   */
  previewPrompt(request: AgentRunRequest): AgentPromptTexts {
    const role = this.roles.findRole(request.role);
    const root = request.workspaceRoot ?? this.options.workspaceRoot;
    const access = buildRoleAccess({
      request,
      root,
      factoryRoot: this.options.factoryRoot,
      domain: this.options.domain,
      layerRoots: this.options.layerRoots,
      writeRoots: this.listWriteRoots(request.role),
    });
    const preflightCommand = findPreflightStack(request) ? PREFLIGHT_PLACEHOLDER : undefined;
    return {
      system: this.prompts.buildSystemPrompt(request, role),
      task: this.buildTaskPrompt({
        request,
        root,
        access,
        ...(preflightCommand ? { preflightCommand } : {}),
      }),
    };
  }

  async run(
    request: AgentRunRequest,
    emit: (progress: AgentProgress) => void,
    signal: AbortSignal
  ): Promise<AgentResult> {
    if (signal.aborted) throw new AbortedError('aborted');
    const role = this.roles.findRole(request.role);
    const root = request.workspaceRoot ?? this.options.workspaceRoot;
    const writes = this.listWriteRoots(request.role).length > 0;
    const query = this.options.query ?? (await loadSdkQuery());
    const abortController = new AbortController();
    signal.addEventListener('abort', () => abortController.abort(signal.reason), { once: true });
    for (const skill of request.context.skills) emit({ type: ProgressType.SkillLoaded, skill });
    const transcript = new SessionTranscript({
      root,
      writes,
      emit,
      resumeTotals: request.resumeTotals,
    });
    let preflight: ReturnType<typeof prepareTaskPreflight>;
    try {
      preflight = prepareTaskPreflight(request, this.options.factoryRoot, root);
      const baseAccess = buildRoleAccess({
        request,
        root,
        factoryRoot: this.options.factoryRoot,
        domain: this.options.domain,
        layerRoots: this.options.layerRoots,
        writeRoots: this.listWriteRoots(request.role),
      });
      const access = this.addPreflightAccess(baseAccess, preflight);
      const session = {
        request,
        role,
        root,
        writes,
        abortController,
        access,
        preflightCommand: preflight?.command,
      };
      await this.executeSession(query, session, { transcript, emit });
    } catch (error) {
      if (signal.aborted) throw new AbortedError('aborted');
      return this.buildFailure(request, `agent runtime error: ${describeError(error)}`);
    } finally {
      preflight?.dispose();
    }
    if (signal.aborted) throw new AbortedError('aborted');
    return this.readResult(request, transcript);
  }

  private addPreflightAccess(
    baseAccess: RoleAccess,
    preflight: ReturnType<typeof prepareTaskPreflight>
  ): RoleAccess {
    return preflight
      ? {
          ...baseAccess,
          readRoots: [...baseAccess.readRoots, preflight.file],
          executables: [...baseAccess.executables, preflight.script],
          sandbox: {
            ...baseAccess.sandbox,
            filesystem: {
              ...baseAccess.sandbox.filesystem,
              allowRead: [
                ...baseAccess.sandbox.filesystem.allowRead,
                preflight.file,
                join(this.options.factoryRoot, 'apps/orchestrator/src'),
              ],
            },
          },
        }
      : baseAccess;
  }

  private async executeSession(
    query: QueryFn,
    session: SessionSpec,
    sink: SessionSink
  ): Promise<void> {
    if (await this.tryResume(query, session, sink)) return;
    if (!session.request.resumeSessionId) return this.runFreshSession(query, session, sink);
    sink.transcript.startFresh();
    // The failed fork may already hold the run's session id: the fresh session takes its own
    // (run-12, F-14: «Session ID … is already in use», the task BLOCKED in 3 s).
    const { sessionId: _taken, ...request } = session.request;
    return this.runFreshSession(query, { ...session, request }, sink);
  }

  /** A new session with the whole task: the first run of a task, or a rework whose session is gone. */
  private async runFreshSession(
    query: QueryFn,
    session: SessionSpec,
    sink: SessionSink
  ): Promise<void> {
    const options = this.buildSessionOptions(session);
    const edited = session.request.promptOverride?.task;
    const { lead } = this.buildSessionPrompt(session.request, session.role);
    const task = edited
      ? edited.replaceAll(PREFLIGHT_PLACEHOLDER, session.preflightCommand ?? '')
      : this.buildTaskPrompt(session);
    const prompt = lead ? `${lead}\n\n${task}` : task;
    sink.emit({
      type: ProgressType.PromptBuilt,
      systemTokens: estimateTokens(options.systemPrompt.append),
      taskTokens: estimateTokens(prompt),
      prompt: { system: options.systemPrompt.append, task: prompt },
    });
    for await (const message of query({ prompt, options })) {
      sink.transcript.readMessage(message);
      if (endsSession(message)) break;
    }
  }

  /**
   * A rework continues the agent's last session of the task (run-4, case 7) as a fork with this
   * run's id. When that session cannot be loaded (another machine, deleted) nothing has happened
   * yet, and the run starts a fresh session with the full prompt: false.
   */
  private async tryResume(
    query: QueryFn,
    session: SessionSpec,
    sink: SessionSink
  ): Promise<boolean> {
    const { request } = session;
    // An edited prompt is a new conversation: the agent hears it whole (Agent lab).
    if (!request.resumeSessionId || request.promptOverride) return false;
    const options: SdkOptions = {
      ...this.buildSessionOptions(session),
      resume: request.resumeSessionId,
      maxBudgetUsd: this.options.maxRunCostUsd + (request.resumeTotals?.costUsd ?? 0),
      forkSession: true,
    };
    const prompt = this.prompts.buildResumePrompt(request, session.preflightCommand);
    sink.emit({
      type: ProgressType.PromptBuilt,
      systemTokens: estimateTokens(options.systemPrompt.append),
      taskTokens: estimateTokens(prompt),
      prompt: { system: options.systemPrompt.append, task: prompt },
    });
    try {
      return await this.readResumed(query({ prompt, options }), sink.transcript);
    } catch (error) {
      // A session that cannot be loaded throws before the agent says anything.
      if (session.abortController.signal.aborted || sink.transcript.hasMessages) throw error;
      return false;
    }
  }

  /**
   * Reads a resumed session; false when it ended before the agent itself answered (the session
   * could not be loaded, reported as an error result). Nothing reaches the transcript until then.
   */
  private async readResumed(
    messages: AsyncIterable<SdkMessage>,
    transcript: SessionTranscript
  ): Promise<boolean> {
    const early: SdkMessage[] = [];
    let answered = false;
    for await (const message of messages) {
      answered ||= message.type === ASSISTANT_MESSAGE;
      if (answered) transcript.readMessages([...early.splice(0), message]);
      else early.push(message);
      if (endsSession(message)) break;
    }
    return answered;
  }

  /** An edited prompt (Agent lab) is sent as the person wrote it: one system prompt, one task. */
  private cachesPrompt(request: AgentRunRequest): boolean {
    return this.options.promptCache !== false && !request.promptOverride;
  }

  /**
   * The session's system prompt and what leads its first message: the role's own part and the
   * task's knowledge (AgentPrompt.buildPromptParts), or the whole prompt as the system prompt.
   */
  private buildSessionPrompt(
    request: AgentRunRequest,
    role: RoleDefinition
  ): { readonly system: string; readonly lead: string } {
    if (!this.cachesPrompt(request)) {
      const whole = request.promptOverride?.system ?? this.prompts.buildSystemPrompt(request, role);
      return { system: whole, lead: '' };
    }
    const parts = this.prompts.buildPromptParts(request, role);
    return { system: parts.stable, lead: parts.perTask };
  }

  private buildTaskPrompt(
    session: Pick<SessionSpec, 'request' | 'access' | 'root' | 'preflightCommand'>
  ): string {
    const { request, access, root, preflightCommand } = session;
    return this.prompts.buildTaskPrompt(request, {
      ...(this.options.layerRoots[request.role]
        ? { layer: this.options.layerRoots[request.role] }
        : {}),
      writeRoots: this.listWriteRoots(request.role),
      ...(preflightCommand ? { preflightCommand } : {}),
      cwd: access.cwd,
      repositoryRoot: root,
      readRoots: access.readRoots,
      qaProjects: access.qaProjects,
      productUrls: this.listProductUrls(request.role),
      osSandbox: this.hasOsSandbox(access),
    });
  }

  private buildSessionOptions(session: SessionSpec): SdkOptions {
    const { request, role, root } = session;
    const hooks = new SessionHooks({
      policy: this.createPolicy(request.role, root, session.access),
      root,
      cwd: session.access.cwd,
      writes: session.writes,
      lintOnSave: this.options.lintOnSave !== false,
    });
    return {
      cwd: session.access.cwd,
      ...(this.options.sandbox === false ? {} : { sandbox: session.access.sandbox }),
      model: request.model ?? this.chooseModel(request.role, request.purpose, Boolean(request.reviewOf?.previous)),
      systemPrompt: {
        type: 'preset',
        preset: 'claude_code',
        append: this.buildSessionPrompt(request, role).system,
        ...(this.cachesPrompt(request) ? { excludeDynamicSections: true } : {}),
      },
      maxTurns: role.maxTurns,
      maxBudgetUsd: this.options.maxRunCostUsd,
      // Reproducibility: no user or project settings of this machine leak into the run.
      settingSources: [],
      tools: [...role.tools],
      allowedTools: [...role.tools],
      disallowedTools: DISALLOWED_TOOLS,
      permissionMode: 'default',
      canUseTool: hooks.checkPermission,
      hooks: hooks.buildHooks(),
      abortController: session.abortController,
      env: this.buildSessionEnv(),
      ...(request.effort ? { effort: request.effort } : {}),
      ...(request.sessionId ? { sessionId: request.sessionId } : {}),
    };
  }

  /**
   * The machine's environment without its secrets (S-3): only the variables the tools need, plus
   * what the Factory sets explicitly; without the API key on a subscription, so the SDK uses the
   * login. Claude Code's auto memory is off: every run starts from the same state and learns only
   * from its context (thesis 3.2), and its memory folder lies outside the repository the agent may read.
   */
  private buildSessionEnv(): Record<string, string | undefined> {
    const env: Record<string, string | undefined> = {
      ...pickSessionEnv(process.env),
      ...(this.options.env ?? {}),
      [AUTO_MEMORY_SWITCH]: DISABLED,
    };
    if (this.kind === ProviderKind.Subscription) delete env[API_KEY];
    return env;
  }

  /** The agent's JSON result; the Quality Service validates the rest against the io-contract. */
  private readResult(request: AgentRunRequest, transcript: SessionTranscript): AgentResult {
    let parsed: unknown;
    try {
      parsed = extractJson(transcript.finalText);
    } catch {
      const who = transcript.resultError ?? 'the agent';
      return this.buildFailure(
        request,
        `${who} returned no JSON result: ${transcript.finalText.slice(-TAIL_LENGTH)}`
      );
    }
    if (!parsed || typeof parsed !== 'object')
      return this.buildFailure(request, 'the agent result is not a JSON object');
    return {
      ...normalizeResult(parsed as AgentResult),
      taskId: request.task.id,
      runId: request.runId,
    };
  }

  private buildFailure(request: AgentRunRequest, summary: string): AgentResult {
    return {
      taskId: request.task.id,
      runId: request.runId,
      status: AgentStatus.Failed,
      summary: summary.slice(0, SUMMARY_LENGTH),
      changedFiles: [],
      acTrace: [],
      selfCheck: [],
    };
  }

  private listWriteRoots(role: AgentRole): readonly string[] {
    return this.options.writeRoots[role] ?? [];
  }

  private createPolicy(role: AgentRole, root: string, access: RoleAccess) {
    return createToolPolicy({
      role,
      tools: this.roles.findRole(role).tools,
      root,
      writeRoots: access.writeRoots,
      readRoots: access.readRoots,
      protectedPaths: access.protectedPaths,
      cwd: access.cwd,
      qaProjects: access.qaProjects,
      executables: access.executables,
      productUrls: this.listProductUrls(role),
      osSandbox: this.hasOsSandbox(access),
    });
  }

  /** Whether the role's commands run in the OS sandbox: QA launches Chromium without it (S-1). */
  private hasOsSandbox(access: RoleAccess): boolean {
    return this.options.sandbox !== false && access.sandbox.enabled;
  }

  /** QA calls the running product (Product preview); every other role has no network. */
  private listProductUrls(role: AgentRole): string[] {
    if (role !== AgentRole.QaAgent) return [];
    return [process.env['API_URL'] ?? '', process.env['BASE_URL'] ?? ''].filter(Boolean);
  }
}
