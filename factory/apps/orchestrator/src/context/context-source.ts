// What an agent's context is made of (thesis 2.3.2): sources by layer, each with its token
// estimate and, for a knowledge file, its path so a real runtime can load its text.
import { existsSync, readFileSync } from 'node:fs';

/** C_core ∪ C_domain ∪ C_stack ∪ C_local ∪ C_task ∪ C_artifact. */
export enum ContextLayer {
  Core = 'core',
  Stack = 'stack',
  Domain = 'domain',
  Local = 'local',
  Task = 'task',
  Artifact = 'artifact',
}

export interface ContextSource {
  readonly layer: ContextLayer;
  readonly ref: string; // path or skill name
  readonly tokens: number;
  /** Absolute path of the knowledge file, so a real agent runtime can load its text. */
  readonly file?: string;
  /** Selected text for the initial prompt; `file` is the full read-only reference. */
  readonly content?: string;
  /**
   * The same text for every task of the role: its preloaded skills, the skills its stack always
   * brings, the stack's profile, a reviewer's conventions. The prompt keeps these in one block
   * the provider caches across runs (run-12: a prompt that differed anywhere was written to the
   * cache whole, 214 runs of 214).
   */
  readonly stable?: boolean;
}

export interface AgentContext {
  readonly skills: readonly string[];
  readonly sources: readonly ContextSource[];
  readonly totalTokens: number;
}

/** About four characters per token. */
const CHARS_PER_TOKEN = 4;
/** What a task's own specification costs: a base and each acceptance criterion. */
const TASK_TOKENS = { base: 120, perCriterion: 40 } as const;
/** An excerpt of the domain invariants per rule the task touches. */
const TOKENS_PER_RULE = 180;

export const estimateTokens = (text: string): number => Math.ceil(text.length / CHARS_PER_TOKEN);

export const readText = (path: string): string =>
  existsSync(path) ? readFileSync(path, 'utf8') : '';

export const removeDuplicates = <Item>(items: readonly Item[]): Item[] => [...new Set(items)];

/** A knowledge file as a source: missing files cost nothing and carry no path. */
export function readSource(layer: ContextLayer, ref: string, path: string): ContextSource {
  const text = readText(path);
  return text
    ? { layer, ref, tokens: estimateTokens(text), file: path }
    : { layer, ref, tokens: 0 };
}

/** A task's specification and criteria (`verifies` for a task QA verifies). */
export function describeTaskSource(
  task: { readonly id: string; readonly acceptanceCriteria: readonly unknown[] },
  prefix = ''
): ContextSource {
  const criteria = task.acceptanceCriteria.length;
  return {
    layer: ContextLayer.Task,
    ref: `${prefix}${task.id} spec + ${criteria} AC`,
    tokens: TASK_TOKENS.base + TASK_TOKENS.perCriterion * criteria,
  };
}

/** The excerpt of the domain invariants a task touches. */
export function describeRulesSource(rules: readonly string[]): ContextSource[] {
  if (!rules.length) return [];
  return [
    {
      layer: ContextLayer.Domain,
      ref: `invariants: ${rules.join(', ')}`,
      tokens: TOKENS_PER_RULE * rules.length,
    },
  ];
}

export function buildContext(
  skills: readonly string[],
  sources: readonly ContextSource[]
): AgentContext {
  return { skills, sources, totalTokens: sources.reduce((sum, source) => sum + source.tokens, 0) };
}
