// What a repair of the environment reports: what the Factory fixed itself, and what only a person
// can fix (one sentence each, with the action).

export interface EnvironmentReport {
  /** What the Factory fixed by itself. */
  readonly fixed: readonly string[];
  /** What only a person can fix: each one sentence with the action. */
  readonly problems: readonly string[];
}

export class ReportBuilder {
  private readonly fixed: string[] = [];
  private readonly problems: string[] = [];

  noteFixed(what: string): void {
    this.fixed.push(what);
  }

  noteProblem(what: string): void {
    this.problems.push(what);
  }

  hasProblems(): boolean {
    return this.problems.length > 0;
  }

  build(): EnvironmentReport {
    return { fixed: [...this.fixed], problems: [...this.problems] };
  }
}
