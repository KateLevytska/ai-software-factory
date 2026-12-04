// The product repository's GitHub origin, read and set from the console: where task branches
// go as pull requests (runtime/pull-requests.ts). The CLI sign-in (gh auth login) stays a
// step on the computer; this module only tells whether it is done. A changed origin takes
// effect for pull requests at the next start of the orchestrator, which is when they are detected.
import { execFile } from 'node:child_process';

const CLI_TIMEOUT_MS = 30_000;
/** How much of a CLI answer a message keeps. */
const MESSAGE_LENGTH = 200;
const OWNER_REPO = /^[\w.-]+\/[\w.-]+$/;
const GITHUB_URL = /^(https:\/\/github\.com\/|git@github\.com:)[\w.-]+\/[\w.-]+(\.git)?$/;

export interface RepositoryStatus {
  /** Pull requests are published now (detected at start). */
  readonly enabled: boolean;
  readonly mode: string;
  readonly url: string | null;
  /** The product repository's origin as it stands. */
  readonly origin: string | null;
  readonly cliSignedIn: boolean;
  readonly workspace: string | null;
  readonly note: string | null;
}

const run = (command: string, args: readonly string[], cwd: string): Promise<{ ok: boolean; out: string }> =>
  new Promise(resolve => {
    execFile(command, [...args], { cwd, timeout: CLI_TIMEOUT_MS }, (error, stdout, stderr) =>
      resolve({ ok: !error, out: `${stdout}${stderr}`.trim() || (error?.message ?? '') })
    );
  });

/** `owner/name` → the HTTPS clone URL; a GitHub URL stays as it is. */
export function toCloneUrl(remote: string): string {
  const value = remote.trim();
  if (OWNER_REPO.test(value)) return `https://github.com/${value}.git`;
  if (GITHUB_URL.test(value)) return value;
  throw new Error('a GitHub repository is needed: owner/name or its https://github.com/… URL');
}

export class GitHubRemote {
  private readonly workspace: string | null;
  constructor(workspace: string | null) {
    this.workspace = workspace;
  }

  async status(current: { enabled: boolean; mode: string; url: string | null }): Promise<RepositoryStatus> {
    if (!this.workspace) return { ...current, origin: null, cliSignedIn: false, workspace: null, note: 'no product repository (FACTORY_WORKSPACE)' };
    const [origin, auth] = await Promise.all([
      run('git', ['remote', 'get-url', 'origin'], this.workspace),
      run('gh', ['auth', 'status'], this.workspace),
    ]);
    const notes = [
      origin.ok ? null : 'no origin yet: set the repository below',
      auth.ok ? null : 'GitHub CLI is not signed in: run `gh auth login` on this computer',
      origin.ok && auth.ok && !current.enabled ? 'pull requests start at the next start of the orchestrator' : null,
    ].filter((note): note is string => note !== null);
    return {
      ...current,
      origin: origin.ok ? origin.out : null,
      cliSignedIn: auth.ok,
      workspace: this.workspace,
      note: notes.length > 0 ? notes.join('; ') : null,
    };
  }

  /** Sets origin of the product repository (adds it when there is none). */
  async setOrigin(remote: string): Promise<string> {
    if (!this.workspace) throw new Error('no product repository to point at GitHub');
    const url = toCloneUrl(remote);
    const existing = await run('git', ['remote', 'get-url', 'origin'], this.workspace);
    const result = await run('git', ['remote', existing.ok ? 'set-url' : 'add', 'origin', url], this.workspace);
    if (!result.ok) throw new Error(`git could not set origin: ${result.out.slice(0, MESSAGE_LENGTH)}`);
    return url;
  }
}
