// Generated API types (stack.yaml → commands.generateApiTypes): the Factory, not an
// agent, turns the approved ApiContract into TypeScript types. The generator is
// fetched with npx (network), which the agents' policy forbids; the Factory runs it
// in main once the contract is new or changed and commits the result there, so every
// task worktree gets it with its next merge of main (FE-STRUCT-07: never hand-written).
import { exec } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { GitWorktrees } from './worktrees.ts';

const GENERATOR_TIMEOUT_MS = 180_000;
const GENERATOR_OUTPUT_BYTES = 8_388_608; // 8 MiB
/** How much of the generator's output a failure keeps. */
const ERROR_TAIL = 600;

export interface ApiTypesOptions {
  /** Main working tree of the product repository. */
  readonly repoRoot: string;
  /** Frontend root in main (the command runs there). */
  readonly layerRoot: string;
  /** The contract, absolute. */
  readonly contract: string;
  /** The command with its placeholders resolved; its `-o <file>` is the output. */
  readonly command: string;
  readonly worktrees: GitWorktrees;
  readonly run?: (command: string, cwd: string) => Promise<{ ok: boolean; out: string }>;
}

export type ApiTypesOutcome =
  { readonly file: string; readonly head: string | null } | { readonly error: string } | null;

const runShell = (command: string, cwd: string) =>
  new Promise<{ ok: boolean; out: string }>(done =>
    exec(
      command,
      { cwd, timeout: GENERATOR_TIMEOUT_MS, maxBuffer: GENERATOR_OUTPUT_BYTES },
      (error, stdout, stderr) => done({ ok: !error, out: `${stdout}${stderr}` })
    )
  );

export class ApiTypes {
  private running: Promise<ApiTypesOutcome> | null = null;
  private readonly options: ApiTypesOptions;

  constructor(options: ApiTypesOptions) {
    this.options = options;
  }

  /** Repository path of the generated file. */
  get output(): string | null {
    const out = /(?:^|\s)-o\s+(\S+)/.exec(this.options.command)?.[1];
    return out
      ? relative(
          this.options.repoRoot,
          resolve(this.options.layerRoot, out.replace(/^['"]|['"]$/g, ''))
        )
      : null;
  }

  /** The contract exists and is newer than its types (or they are missing). */
  isNeeded(): boolean {
    const { contract, repoRoot } = this.options;
    const output = this.output;
    if (!output || !existsSync(contract)) return false;
    const file = join(repoRoot, output);
    return !existsSync(file) || statSync(file).mtimeMs < statSync(contract).mtimeMs;
  }

  /**
   * The Agent lab: an experiment's branch may carry its own contract (the architect's experiment).
   * Its types are generated in that worktree from that contract and committed there, as the
   * Factory does in main; nothing is committed when they are already up to date.
   */
  async refreshIn(root: string): Promise<ApiTypesOutcome> {
    const { repoRoot, layerRoot, contract, worktrees } = this.options;
    const output = this.output;
    if (!output || !existsSync(join(root, relative(repoRoot, contract)))) return null;
    const done = await (this.options.run ?? runShell)(
      this.options.command,
      join(root, relative(repoRoot, layerRoot))
    );
    if (!done.ok || !existsSync(join(root, output)))
      return { error: `generateApiTypes failed: ${done.out.trim().slice(-ERROR_TAIL)}` };
    if (!worktrees.hasChanges(root, output)) return null;
    const head = worktrees.commit(
      root,
      `Generate API types from the branch's ${relative(repoRoot, contract)}\n\nBy the Factory in the Agent lab (stack command generateApiTypes).`
    );
    return { file: output, head };
  }

  /** Generates and commits when needed; one generation at a time. */
  refresh(): Promise<ApiTypesOutcome> {
    if (this.running) return this.running;
    if (!this.isNeeded()) return Promise.resolve(null);
    const output = this.output!;
    this.running = (async (): Promise<ApiTypesOutcome> => {
      const done = await (this.options.run ?? runShell)(
        this.options.command,
        this.options.layerRoot
      );
      if (!done.ok || !existsSync(join(this.options.repoRoot, output)))
        return { error: `generateApiTypes failed: ${done.out.trim().slice(-ERROR_TAIL)}` };
      const contract = relative(this.options.repoRoot, this.options.contract);
      const head = await this.options.worktrees.commitMain(
        [output],
        `Generate API types from ${contract}\n\nBy the Factory (stack command generateApiTypes).`
      );
      return { file: output, head };
    })().finally(() => {
      this.running = null;
    });
    return this.running;
  }
}
