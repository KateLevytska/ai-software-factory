// Pull requests of task branches (thesis 3.2: Repository Adapter). Each task's
// branch is published as one pull request: the description says what the task is
// for and what its checks found, reviewers' and QA's findings become comments,
// and merging the branch into main locally and pushing main marks it merged.
// Publishing is enabled by the person through project.yaml → repository.remote
// (a GitHub repository created by `npm run workspace:init -- --github`); without a
// remote, or without the GitHub CLI signed in, the branch stays local and the
// console shows it instead. A failure of GitHub never stops a task.
import { RepositoryMode, PullRequestState } from '../../../../packages/contracts/src/index.ts';
import { execFile } from 'node:child_process';
import type { TaskPullRequest } from '../../../../packages/contracts/src/index.ts';

const CLI_TIMEOUT_MS = 90_000;
const CLI_OUTPUT_BYTES = 8_388_608; // 8 MiB
/** How much of a CLI answer an error message keeps. */
const MESSAGE_LENGTH = 300;

export interface PullRequestHost {
  readonly mode: RepositoryMode.Github | RepositoryMode.Local;
  /** Web address of the repository. */
  readonly url: string | null;
  /** Pushes the branch and opens its pull request, or updates the open one. */
  publish(pr: TaskPullRequest, title: string, body: string): Promise<TaskPullRequest>;
  comment(pr: TaskPullRequest, body: string): Promise<void>;
  /** main now contains the branch: push main (GitHub marks the pull request merged). */
  recordMerge(pr: TaskPullRequest): Promise<TaskPullRequest>;
}

type Exec = (
  command: string,
  args: readonly string[],
  cwd: string
) => Promise<{ ok: boolean; out: string }>;

const runCli: Exec = (command, args, cwd) =>
  new Promise(resolve => {
    execFile(
      command,
      [...args],
      { cwd, timeout: CLI_TIMEOUT_MS, maxBuffer: CLI_OUTPUT_BYTES },
      (error, stdout, stderr) =>
        resolve({ ok: !error, out: `${stdout}${stderr}`.trim() || (error?.message ?? '') })
    );
  });

/** A branch that is never published: the pull request is a local record. */
export class LocalPullRequests implements PullRequestHost {
  readonly mode = RepositoryMode.Local;
  readonly url = null;
  async publish(pr: TaskPullRequest): Promise<TaskPullRequest> {
    return {
      ...pr,
      state:
        pr.state === PullRequestState.Merged ? PullRequestState.Merged : PullRequestState.Local,
    };
  }
  async comment(): Promise<void> {}
  async recordMerge(pr: TaskPullRequest): Promise<TaskPullRequest> {
    return { ...pr, state: PullRequestState.Merged };
  }
}

/** A GitHub repository the pull requests go to, and how its CLI runs. */
export interface GitHubHost {
  readonly repoRoot: string;
  readonly url: string | null;
  readonly onError: (message: string) => void;
  readonly run?: Exec;
}

export class GitHubPullRequests implements PullRequestHost {
  readonly mode = RepositoryMode.Github;
  readonly url: string | null;
  private readonly repoRoot: string;
  private readonly run: Exec;
  private readonly onError: (message: string) => void;

  constructor(host: GitHubHost) {
    this.repoRoot = host.repoRoot;
    this.url = host.url;
    this.run = host.run ?? runCli;
    this.onError = host.onError;
  }

  /** GitHub when origin is a GitHub repository and the GitHub CLI is signed in; local otherwise. */
  static async detect(
    repoRoot: string,
    onError: (message: string) => void,
    run: Exec = runCli
  ): Promise<PullRequestHost> {
    const remote = await run('git', ['remote', 'get-url', 'origin'], repoRoot);
    if (!remote.ok || !/github\.com/.test(remote.out)) return new LocalPullRequests();
    const auth = await run('gh', ['auth', 'status'], repoRoot);
    if (!auth.ok) {
      onError(
        `GitHub CLI is not signed in (gh auth login): pull requests stay local. ${auth.out.slice(0, MESSAGE_LENGTH)}`
      );
      return new LocalPullRequests();
    }
    const url = remote.out
      .trim()
      .replace(/^git@github\.com:/, 'https://github.com/')
      .replace(/\.git$/, '');
    return new GitHubPullRequests({ repoRoot, url, onError, run });
  }

  private async runStep(
    command: string,
    args: readonly string[]
  ): Promise<{ ok: boolean; out: string }> {
    const result = await this.run(command, args, this.repoRoot);
    if (!result.ok)
      this.onError(
        `${command} ${args.slice(0, 2).join(' ')}: ${result.out.slice(0, MESSAGE_LENGTH)}`
      );
    return result;
  }

  async publish(pr: TaskPullRequest, title: string, body: string): Promise<TaskPullRequest> {
    const pushed = await this.runStep('git', [
      'push',
      '--force-with-lease',
      '-u',
      'origin',
      `${pr.branch}:${pr.branch}`,
    ]);
    if (!pushed.ok) return pr;
    if (pr.number) {
      await this.runStep('gh', ['pr', 'edit', String(pr.number), '--title', title, '--body', body]);
      return { ...pr, state: PullRequestState.Open };
    }
    const created = await this.runStep('gh', [
      'pr',
      'create',
      '--base',
      'main',
      '--head',
      pr.branch,
      '--title',
      title,
      '--body',
      body,
    ]);
    const url = /https:\/\/github\.com\/\S+\/pull\/(\d+)/.exec(created.out);
    return url ? { ...pr, state: PullRequestState.Open, url: url[0], number: Number(url[1]) } : pr;
  }

  async comment(pr: TaskPullRequest, body: string): Promise<void> {
    if (pr.number) await this.runStep('gh', ['pr', 'comment', String(pr.number), '--body', body]);
  }

  async recordMerge(pr: TaskPullRequest): Promise<TaskPullRequest> {
    const pushed = await this.runStep('git', ['push', 'origin', 'main']);
    return pushed.ok ? { ...pr, state: PullRequestState.Merged } : pr;
  }
}
