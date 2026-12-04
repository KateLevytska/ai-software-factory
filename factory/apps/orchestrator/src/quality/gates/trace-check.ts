// The base of the gates that follow a run's trace into the repository (ac-trace, domain-trace,
// verification-trace): they collect problems and check that the files the agent names exist and
// are tests of the stack.
import { judgeProblems, type GateVerdict } from './verdict.ts';

export interface WorkspaceView {
  exists(repoPath: string): boolean;
  read(repoPath: string): string | null;
}

/** Recognises test files of the stack (repository-relative path). */
export type TestMatcher = (path: string) => boolean;

export const SPEC_TS: TestMatcher = path => /\.spec\.ts$/.test(path);

/** Where a trace is checked: the repository (absent: only the trace itself) and the stack's test files. */
export interface TraceFiles {
  readonly workspace?: WorkspaceView;
  readonly isTest?: TestMatcher;
}

export abstract class TraceCheck {
  protected readonly problems: string[] = [];
  protected readonly workspace: WorkspaceView | undefined;
  protected readonly isTest: TestMatcher;

  constructor(files: TraceFiles = {}) {
    this.workspace = files.workspace;
    this.isTest = files.isTest ?? SPEC_TS;
  }

  /** The verdict: the problems found, or the passing detail. */
  protected judge(passDetail: () => string): GateVerdict {
    return judgeProblems(this.problems, passDetail);
  }

  protected report(problem: string): void {
    this.problems.push(problem);
  }

  /** A path that should exist; without a repository every path is taken on trust. */
  protected isMissing(path: string): boolean {
    return this.workspace !== undefined && !this.workspace.exists(path);
  }

  /** The text of a file, or empty without a repository or when it is gone. */
  protected readText(path: string): string {
    return this.workspace?.read(path) ?? '';
  }

  /** A file named as a test: it must be one of the stack's tests and exist. */
  protected checkTestFile(label: string, test: string): boolean {
    if (!this.isTest(test)) this.report(`${label}: ${test} is not a test file`);
    else if (this.isMissing(test)) this.report(`${label}: ${test} does not exist`);
    else return true;
    return false;
  }
}
