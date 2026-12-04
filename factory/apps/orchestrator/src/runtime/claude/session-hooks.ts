// The hooks of an agent session (thesis 3.3): every tool call passes the Factory's policy first,
// shell commands run on the Factory's Node, and every file the agent saves is formatted and
// lint-fixed at once, the agent hearing only what is left (lint on save).
import { relative, resolve } from 'node:path';
import { resolveProductPath } from '../file-scope.ts';
import { checkSavedFile, saveNote } from '../lint-on-save.ts';
import { prependFactoryNode } from '../shell-policy.ts';
import type { PermissionResult, SdkOptions, ToolUseHook } from './sdk.ts';

/** Tools that save a file the agent wrote. */
const SAVING_TOOLS: ReadonlySet<string> = new Set(['Write', 'Edit', 'MultiEdit']);
const SHELL_TOOL = 'Bash';

type Policy = (toolName: string, input: Record<string, unknown>, cwd?: string) => string | null;
type ToolInput = Record<string, unknown>;

const readInput = (input: { tool_input: unknown }): ToolInput =>
  (input.tool_input ?? {}) as ToolInput;

/** What the session needs to guard its tools. */
export interface SessionGuard {
  readonly policy: Policy;
  readonly root: string;
  readonly cwd?: string;
  /** Whether the role writes files: only then is a saved file linted. */
  readonly writes: boolean;
  readonly lintOnSave: boolean;
}

export class SessionHooks {
  private readonly guard: SessionGuard;

  constructor(guard: SessionGuard) {
    this.guard = guard;
  }

  /** The SDK's permission check: the policy decides. */
  readonly checkPermission = async (
    toolName: string,
    input: ToolInput
  ): Promise<PermissionResult> => {
    const normalized = this.normalizeInput(toolName, input);
    const reason = this.guard.policy(toolName, normalized);
    return reason
      ? { behavior: 'deny', message: reason }
      : { behavior: 'allow', updatedInput: normalized };
  };

  /** Called before every tool call, also for tools that need no permission (Read, Glob, Grep). */
  readonly checkBeforeTool: ToolUseHook = async input => {
    const toolInput = this.normalizeInput(input.tool_name, readInput(input));
    const reason = this.guard.policy(input.tool_name, toolInput, input.cwd);
    if (reason)
      return {
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'deny',
          permissionDecisionReason: reason,
        },
      };
    if (input.tool_name !== SHELL_TOOL || typeof toolInput['command'] !== 'string')
      return { hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput: toolInput } };
    const command = prependFactoryNode(toolInput['command']);
    return {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'allow',
        updatedInput: { ...toolInput, command },
      },
    };
  };

  private normalizeInput(tool: string, input: ToolInput): ToolInput {
    if (!this.guard.cwd || tool === SHELL_TOOL) return input;
    const normalized = { ...input };
    for (const key of ['file_path', 'notebook_path', 'path']) {
      if (typeof input[key] === 'string')
        normalized[key] = resolveProductPath(this.guard.root, this.guard.cwd, input[key]);
    }
    return tool === 'Glob' ? this.normalizeGlob(normalized) : normalized;
  }

  private normalizeGlob(input: ToolInput): ToolInput {
    if (!this.guard.cwd || typeof input['pattern'] !== 'string' || input['pattern'].startsWith('/'))
      return input;
    const prefix = input['pattern'].split(/[*?{[]/)[0];
    if (!prefix) return input;
    const here = typeof input['path'] === 'string' ? input['path'] : this.guard.cwd;
    const resolved = resolveProductPath(this.guard.root, here, prefix);
    return {
      ...input,
      pattern: resolved + (prefix.endsWith('/') ? '/' : '') + input['pattern'].slice(prefix.length),
    };
  }

  /** Lint on save: the Factory formats and lint-fixes every file the agent writes (no tokens). */
  readonly lintAfterSave: ToolUseHook = async input => {
    const target = this.normalizeInput(input.tool_name, readInput(input))['file_path'];
    if (!this.guard.writes || !SAVING_TOOLS.has(input.tool_name) || typeof target !== 'string')
      return {};
    const { root } = this.guard;
    const note = saveNote(checkSavedFile(target, root), relative(root, resolve(root, target)));
    return note
      ? { hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: note } }
      : {};
  };

  /** The hooks as the SDK takes them. */
  buildHooks(): SdkOptions['hooks'] {
    return {
      PreToolUse: [{ hooks: [this.checkBeforeTool] }],
      ...(this.guard.lintOnSave ? { PostToolUse: [{ hooks: [this.lintAfterSave] }] } : {}),
    };
  }
}
