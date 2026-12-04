// What a Claude Agent SDK session says, as the Factory's progress (thesis 2.6.1): tool calls and
// their results, files the agent changed, token usage per turn and in total, the cost, and the
// final text with the agent's result.
import type { AgentProgress } from '../provider.ts';
import { FILE_WRITE_TOOLS, POLICY } from '../shell-policy.ts';
import { listChangedFiles } from './repository-files.ts';
import type {
  SdkAssistantMessage,
  SdkMessage,
  SdkModelUsage,
  SdkResultMessage,
  SdkUsage,
  SdkUserMessage,
} from './sdk.ts';
import { ProgressType, FileChange, ToolOutcome } from '../agent-values.ts';

interface Tokens {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

const NO_TOKENS: Tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
/** How much of a tool's input or result the timeline keeps. */
const INPUT_LENGTH = 200;
const DETAIL_LENGTH = 240;
const SHELL_TOOL = 'Bash';
const SUCCESS = 'success';

type Block = Readonly<Record<string, unknown>>;

const readTokens = (usage: SdkUsage): Tokens => ({
  input: usage.input_tokens ?? 0,
  output: usage.output_tokens ?? 0,
  cacheRead: usage.cache_read_input_tokens ?? 0,
  cacheWrite: usage.cache_creation_input_tokens ?? 0,
});

const subtractTokens = (now: Tokens, before: Tokens): Tokens => ({
  input: Math.max(0, now.input - before.input),
  output: Math.max(0, now.output - before.output),
  cacheRead: Math.max(0, now.cacheRead - before.cacheRead),
  cacheWrite: Math.max(0, now.cacheWrite - before.cacheWrite),
});

const addModelUsage = (sum: Tokens, model: SdkModelUsage): Tokens => ({
  input: sum.input + (model.inputTokens ?? 0),
  output: sum.output + (model.outputTokens ?? 0),
  cacheRead: sum.cacheRead + (model.cacheReadInputTokens ?? 0),
  cacheWrite: sum.cacheWrite + (model.cacheCreationInputTokens ?? 0),
});

/** Text of a tool result block (a string or a list of text blocks). */
export function readToolResultText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map(entry => (entry as { text?: unknown } | null)?.text)
    .map(text => (typeof text === 'string' ? text : ''))
    .join(' ');
}

/** What a tool call is about, in one line: its command, its file, or its input. */
function summarizeToolInput(input: Readonly<Record<string, unknown>>): string {
  const target = input['file_path'] ?? input['notebook_path'];
  if (typeof input['command'] === 'string') return input['command'];
  if (typeof target === 'string') return target;
  return JSON.stringify(input).slice(0, INPUT_LENGTH);
}

/** A ```json block: where the agent writes its result (result-format). */
const RESULT_BLOCK = /```json\s*\n/;

export class SessionTranscript {
  private received = 0;
  private resumeTotals: { readonly usage: Tokens; readonly costUsd: number } | undefined;
  private lastText = '';
  /** The latest text with a ```json block: the result, also when prose follows it (run-6, F-08). */
  private lastResultText = '';
  private sessionError: string | null = null;
  private readonly emit: (progress: AgentProgress) => void;
  private readonly root: string;
  /** Whether the role writes files: only then are changed files followed. */
  private readonly writes: boolean;
  /** Usage per API response: streamed messages of one response repeat its id with growing figures. */
  private readonly responses = new Map<string, Tokens>();
  private readonly tools = new Map<string, string>();
  private files: Map<string, number>;

  /**
   * The agent's result: its last text, a JSON block at the end. When the agent wrote its JSON and
   * then a prose summary after it ("the result JSON is in my last message"), the latest text with
   * a JSON block is the result (run-6, F-08).
   */
  get finalText(): string {
    if (RESULT_BLOCK.test(this.lastText) || !this.lastResultText) return this.lastText;
    return this.lastResultText;
  }

  /** Why the session itself ended badly, when it did. */
  get resultError(): string | null {
    return this.sessionError;
  }

  constructor(session: {
    readonly root: string;
    readonly writes: boolean;
    readonly resumeTotals?: { readonly usage: Tokens; readonly costUsd: number };
    readonly emit: (progress: AgentProgress) => void;
  }) {
    this.root = session.root;
    this.resumeTotals = session.resumeTotals;
    this.writes = session.writes;
    this.emit = session.emit;
    this.files = session.writes ? listChangedFiles(session.root) : new Map<string, number>();
  }

  /** A missing parent session falls back to a new session, with no inherited totals. */
  startFresh(): void {
    this.resumeTotals = undefined;
    this.emit({
      type: ProgressType.UsageTotal,
      usage: { ...NO_TOKENS },
      sessionUsage: { ...NO_TOKENS },
      turns: 0,
    });
    this.emit({ type: ProgressType.Cost, usd: 0, sessionUsd: 0 });
  }

  /** Whether the session said anything yet. */
  get hasMessages(): boolean {
    return this.received > 0;
  }

  /** Several messages in the order they arrived. */
  readMessages(messages: readonly SdkMessage[]): void {
    for (const message of messages) this.readMessage(message);
  }

  readMessage(message: SdkMessage): void {
    this.received++;
    if (message.type === 'assistant' && 'message' in message)
      this.readAssistant(message as SdkAssistantMessage);
    else if (message.type === 'user' && 'message' in message)
      this.readToolResults(message as SdkUserMessage);
    else if (message.type === 'result' && 'subtype' in message)
      this.readResult(message as SdkResultMessage);
  }

  private readAssistant(message: SdkAssistantMessage): void {
    const { content, usage, id } = message.message;
    for (const block of content) this.readAssistantBlock(block);
    if (usage) this.countUsage(id ?? `turn-${this.responses.size + 1}`, readTokens(usage));
  }

  private readAssistantBlock(block: Block): void {
    if (block['type'] === 'text' && typeof block['text'] === 'string') this.keepText(block['text']);
    if (block['type'] !== 'tool_use' || typeof block['name'] !== 'string') return;
    if (typeof block['id'] === 'string') this.tools.set(block['id'], block['name']);
    const input = (block['input'] ?? {}) as Record<string, unknown>;
    this.emit({
      type: ProgressType.ToolCall,
      tool: block['name'],
      input: summarizeToolInput(input),
    });
  }

  private keepText(text: string): void {
    this.lastText = text;
    if (RESULT_BLOCK.test(text)) this.lastResultText = text;
  }

  private countUsage(responseId: string, now: Tokens): void {
    const delta = subtractTokens(now, this.responses.get(responseId) ?? NO_TOKENS);
    this.responses.set(responseId, now);
    if (delta.input + delta.output + delta.cacheRead + delta.cacheWrite > 0)
      this.emit({ type: ProgressType.Usage, turn: this.responses.size, delta });
  }

  private readToolResults(message: SdkUserMessage): void {
    if (!Array.isArray(message.message.content)) return;
    for (const block of message.message.content) this.readToolResult(block);
  }

  private readToolResult(block: Block): void {
    if (block['type'] !== 'tool_result' || typeof block['tool_use_id'] !== 'string') return;
    const tool = this.tools.get(block['tool_use_id']);
    const text = readToolResultText(block['content']);
    const outcome = this.classifyOutcome(text, Boolean(block['is_error']));
    this.emit({
      type: ProgressType.ToolResult,
      tool: tool ?? 'tool',
      outcome,
      detail: text.replace(/\s+/g, ' ').trim().slice(0, DETAIL_LENGTH),
    });
    if (
      outcome === ToolOutcome.Ok &&
      this.writes &&
      tool &&
      (FILE_WRITE_TOOLS.has(tool) || tool === SHELL_TOOL)
    )
      this.emitChangedFiles();
  }

  private classifyOutcome(text: string, isError: boolean): ToolOutcome {
    if (text.includes(POLICY)) return ToolOutcome.Denied;
    return isError ? ToolOutcome.Error : ToolOutcome.Ok;
  }

  /** Files a tool wrote, including through the shell: the repository is the evidence. */
  private emitChangedFiles(): void {
    const now = listChangedFiles(this.root);
    for (const [path, modified] of now) {
      const was = this.files.get(path);
      if (was === undefined)
        this.emit({ type: ProgressType.FileChanged, path, change: FileChange.Added });
      else if (was !== modified)
        this.emit({ type: ProgressType.FileChanged, path, change: FileChange.Modified });
    }
    this.files = now;
  }

  private readResult(message: SdkResultMessage): void {
    if (message.modelUsage) {
      const usage = Object.values(message.modelUsage).reduce(addModelUsage, { ...NO_TOKENS });
      this.emit({
        type: ProgressType.UsageTotal,
        usage: this.resumeTotals ? subtractTokens(usage, this.resumeTotals.usage) : usage,
        sessionUsage: usage,
        turns: message.num_turns ?? this.responses.size,
      });
    }
    if (typeof message.total_cost_usd === 'number')
      this.emit({
        type: ProgressType.Cost,
        usd: Math.max(0, message.total_cost_usd - (this.resumeTotals?.costUsd ?? 0)),
        sessionUsd: message.total_cost_usd,
      });
    if (typeof message.result === 'string') this.keepText(message.result);
    if (message.is_error || message.subtype !== SUCCESS)
      this.sessionError = `session ended with ${message.subtype}`;
  }
}
