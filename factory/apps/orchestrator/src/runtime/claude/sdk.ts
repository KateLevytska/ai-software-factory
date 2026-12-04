// The part of the Claude Agent SDK the provider uses (the package is loaded lazily, so the
// orchestrator runs without it when no real agent runs).
import type { Effort } from '../../../../../packages/contracts/src/index.ts';

export type PermissionResult =
  | { behavior: 'allow'; updatedInput: Record<string, unknown> }
  | { behavior: 'deny'; message: string };

export type ToolUseHook = (input: {
  tool_name: string;
  tool_input: unknown;
  cwd?: string;
}) => Promise<Record<string, unknown>>;

export interface SdkOptions {
  cwd: string;
  sandbox?: {
    enabled: boolean;
    failIfUnavailable: boolean;
    allowUnsandboxedCommands: boolean;
    autoAllowBashIfSandboxed: boolean;
    filesystem: {
      denyRead: string[];
      allowRead: string[];
      allowWrite: string[];
      denyWrite: string[];
    };
    network: {
      allowedDomains: string[];
      strictAllowlist: boolean;
      allowLocalBinding: boolean;
      /** macOS only: XPC/Mach services sandboxed commands may look up (Chromium for QA). */
      allowMachLookup?: string[];
    };
  };
  model: string;
  systemPrompt: {
    type: 'preset';
    preset: 'claude_code';
    append: string;
    /** Claude Code's per-session sections (working directory, git status) go to the first message. */
    excludeDynamicSections?: boolean;
  };
  maxTurns: number;
  maxBudgetUsd: number;
  settingSources: never[];
  /** The only built-in tools the session has: the role's tools (agent.md → tools). */
  tools: string[];
  /** The role's tools run without a permission prompt; the PreToolUse hook still guards every call. */
  allowedTools: string[];
  disallowedTools: string[];
  permissionMode: 'default';
  canUseTool: (toolName: string, input: Record<string, unknown>) => Promise<PermissionResult>;
  /** Called before every tool call, also for tools that need no permission (Read, Glob, Grep). */
  hooks: { PreToolUse: { hooks: ToolUseHook[] }[]; PostToolUse?: { hooks: ToolUseHook[] }[] };
  abortController: AbortController;
  env: Record<string, string | undefined>;
  effort?: Effort;
  /** This run's session id (a UUID), so a rework can continue it. */
  sessionId?: string;
  /** The session a rework continues, forked to `sessionId` (run-4, case 7). */
  resume?: string;
  forkSession?: boolean;
}

export interface SdkUsage {
  input_tokens?: number;
  output_tokens?: number;
  cache_read_input_tokens?: number;
  cache_creation_input_tokens?: number;
}

/** Usage of one model in a session's result. */
export interface SdkModelUsage {
  inputTokens?: number;
  outputTokens?: number;
  cacheReadInputTokens?: number;
  cacheCreationInputTokens?: number;
}

export interface SdkAssistantMessage {
  type: 'assistant';
  message: {
    id?: string;
    content: readonly (
      | { type: string; id?: string; name?: string; input?: unknown; text?: string }
      | Record<string, unknown>
    )[];
    usage?: SdkUsage;
  };
}

/** Tool results come back to the model as a user message. */
export interface SdkUserMessage {
  type: 'user';
  message: { content: readonly Record<string, unknown>[] | string };
}

export interface SdkResultMessage {
  type: 'result';
  subtype: string;
  is_error?: boolean;
  result?: string;
  total_cost_usd?: number;
  num_turns?: number;
  modelUsage?: Readonly<Record<string, SdkModelUsage>>;
}

/** The SDK messages this provider reads; everything else is ignored. */
export type SdkMessage = SdkAssistantMessage | SdkUserMessage | SdkResultMessage | { type: string };

export type QueryFn = (params: {
  prompt: string;
  options: SdkOptions;
}) => AsyncIterable<SdkMessage>;

const SDK_PACKAGE = '@anthropic-ai/claude-agent-sdk';

/** Loads `query` from @anthropic-ai/claude-agent-sdk (installed with the orchestrator's dependencies). */
export async function loadSdkQuery(): Promise<QueryFn> {
  try {
    const sdk = (await import(SDK_PACKAGE as string)) as { query: QueryFn };
    return sdk.query;
  } catch {
    throw new Error(`${SDK_PACKAGE} is not installed: run \`npm install\` in apps/orchestrator`);
  }
}
