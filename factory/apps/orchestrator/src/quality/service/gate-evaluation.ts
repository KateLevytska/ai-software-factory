// One evaluation of a run in the workspace: the gates in validation.yaml order, each skipped when
// the evaluation is stopped, the output contract failed or a gate it needs did not pass. QA suites
// collect their failing tests for the defect-evidence gate that follows them.
import { rmSync } from 'node:fs';
import { GateOutcome } from '../../../../../packages/contracts/src/index.ts';
import type { AgentResult } from '../../runtime/provider.ts';
import { VerificationOutcome } from '../../runtime/agent-values.ts';
import type { CommandOutcome } from '../command.ts';
import { GateId, GateKind, type GateDefinition } from '../gate-config.ts';
import { checkDefectEvidence, type FailingTest, type GateVerdict } from '../gates.ts';
import { isSameTest, TestOutcome } from '../junit.ts';
import {
  buildCheck,
  skipGate,
  type CheckTiming,
  type GateCheck,
  type QualityRequest,
} from './quality-report.ts';
import { judgeSuite, listFailingTests, type SuiteVerdict } from './suite-verdict.ts';

/** A command's outcome, and whether it was reused because the sources did not change. */
export interface CommandRun {
  readonly outcome: CommandOutcome;
  readonly cached: boolean;
}

/** The judges of the service, bound to the files of this evaluation. */
export interface WorkspaceJudges {
  judgeContract(request: QualityRequest): GateVerdict;
  judgeTrace(gate: GateDefinition, request: QualityRequest): GateVerdict;
  judgeScope(result: AgentResult): GateVerdict;
  judgeCoverage(gate: GateDefinition, result: AgentResult): GateVerdict;
  judgeCommand(
    gate: GateDefinition,
    outcome: CommandOutcome,
    taskFiles?: readonly string[]
  ): GateVerdict;
  runCommand(
    gate: GateDefinition,
    fingerprint: string | null,
    signal: AbortSignal
  ): Promise<CommandRun>;
  /** The JUnit report of a suite gate, absolute; null when the gate configures none. */
  findSuiteReport(gate: GateDefinition): string | null;
}

export interface GateEvaluationSetup {
  readonly judges: WorkspaceJudges;
  readonly request: QualityRequest;
  /** Fingerprint of the sources; null: command results are never reused. */
  readonly fingerprint: string | null;
  readonly onCheck: (check: GateCheck) => void;
  readonly signal: AbortSignal;
}

const REPORT_NOT_CONFIGURED = '(report not configured)';

/** A test the QA agent names, as a failing JUnit case to match against. */
const toFailingCase = (test: FailingTest) => ({
  name: test.name,
  classname: '',
  outcome: TestOutcome.Failed,
  message: '',
});

/** A regular expression that matches any of the titles, each literally. */
const matchTitles = (titles: readonly string[]): string =>
  titles.map(title => title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

/** The suite's command narrowed to the given tests (Playwright `--grep`); none found is no failure. */
export function narrowToTests(command: string, titles: readonly string[]): string {
  const pattern = matchTitles(titles).replace(/'/g, "'\\''");
  return `${command} --grep '${pattern}' --pass-with-no-tests`;
}

/** Environment variable the QA Playwright config reads as its `grep`, so dependency projects are narrowed too. */
export const TEST_GREP_ENV = 'QA_TEST_GREP';
const shellQuote = (text: string): string => `'${text.replace(/'/g, "'\\''")}'`;

/**
 * The suite's command narrowed to the tests of these tasks: titles start with the task id (QA-TRACE).
 * `--grep` narrows the projects asked for; the config reads the same pattern from the environment
 * for the projects they depend on (api-clock), which `--grep` leaves whole. Case-sensitive (`/…/`),
 * so the lower-case id in a file name never matches; none found is no failure.
 */
export function narrowToTasks(command: string, taskIds: readonly string[]): string {
  const ids = taskIds.map(id => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const pattern = `(^|\\s)(${ids})\\b`;
  return `${TEST_GREP_ENV}=${shellQuote(pattern)} ${command} --grep ${shellQuote(`/${pattern}/`)} --pass-with-no-tests`;
}

/**
 * A suite narrowed to the verified tasks may hold none of their tests (an API-only task in the e2e
 * project of an Acceptance suite): that is no failure; verification-trace already holds QA to tests
 * that exist for every criterion it calls passed or failed.
 */
function describeNoTestsOfTasks(
  judged: SuiteVerdict,
  taskIds: readonly string[] | undefined
): SuiteVerdict {
  if (!taskIds?.length || judged.cases?.length !== 0) return judged;
  return {
    verdict: {
      outcome: GateOutcome.Pass,
      detail: `no test of ${taskIds.join(', ')} in this project`,
    },
    cases: judged.cases,
  };
}

export class GateEvaluation {
  readonly checks: GateCheck[] = [];
  private readonly setup: GateEvaluationSetup;
  /** QA: assertion failures of the suites so far; null until a suite ran. */
  private failing: FailingTest[] | null = null;

  constructor(setup: GateEvaluationSetup) {
    this.setup = setup;
  }

  async runGate(gate: GateDefinition): Promise<void> {
    const skipped = this.findSkipReason(gate);
    if (skipped) return this.record(gate, skipGate(skipped));
    const started = Date.now();
    const verdict = this.judgeData(gate);
    if (verdict) return this.record(gate, verdict, { durationMs: Date.now() - started });
    if (gate.kind === GateKind.Suite) return this.runSuite(gate);
    if (gate.kind === GateKind.Command) return this.runCommand(gate);
    return undefined;
  }

  private findSkipReason(gate: GateDefinition): string | null {
    if (this.setup.signal.aborted) return 'evaluation stopped';
    if (
      gate.id !== GateId.OutputContract &&
      this.findOutcome(GateId.OutputContract) === GateOutcome.Fail
    )
      return 'output contract is invalid';
    const unmet = gate.needs.filter(need => {
      const outcome = this.findOutcome(need);
      return outcome !== undefined && outcome !== GateOutcome.Pass;
    });
    return unmet.length ? `needs ${unmet.join(', ')} to pass` : null;
  }

  private findOutcome(gateId: string): GateOutcome | undefined {
    return this.checks.find(check => check.gate === gateId)?.outcome;
  }

  /** Gates judged from data alone; null for the gates that run a command. */
  private judgeData(gate: GateDefinition): GateVerdict | null {
    const { judges, request } = this.setup;
    switch (gate.kind) {
      case GateKind.Schema:
        return judges.judgeContract(request);
      case GateKind.Diff:
        return judges.judgeScope(request.result);
      case GateKind.Trace:
        return judges.judgeTrace(gate, request);
      case GateKind.Defects:
        return this.judgeDefects();
      case GateKind.Coverage:
        return judges.judgeCoverage(gate, request.result);
      default:
        return null;
    }
  }

  private judgeDefects(): GateVerdict {
    const { request } = this.setup;
    return checkDefectEvidence(request.related ?? [], request.result, {
      failing: this.failing ?? [],
      matches: (reported, test) => isSameTest(reported, toFailingCase(test)),
    });
  }

  /** QA verified at least one criterion from outside (passed or failed), so its suites must run tests. */
  private expectsBlackBoxTests(): boolean {
    const verified = this.setup.request.result.verified;
    if (!verified) return true;
    return verified.some(
      entry =>
        entry.outcome === VerificationOutcome.Passed || entry.outcome === VerificationOutcome.Failed
    );
  }

  /** The product under test lives outside this root: suite results are never reused. */
  private async runSuite(gate: GateDefinition): Promise<void> {
    const report = {
      file: this.setup.judges.findSuiteReport(gate),
      name: gate.report ?? REPORT_NOT_CONFIGURED,
    };
    // A failed runner must never inherit a recent report from its previous invocation.
    if (report.file) rmSync(report.file, { force: true });
    const recheck = this.setup.request.recheckTests ?? [];
    const run = recheck.length ? { ...gate, narrowedTo: recheck } : this.narrowToVerified(gate);
    const { outcome } = await this.setup.judges.runCommand(run, null, this.setup.signal);
    // A project with none of the defects' tests runs nothing after a fix, and that is right.
    const expectsTests = !recheck.length && this.expectsBlackBoxTests();
    const judged = judgeSuite(outcome, report, expectsTests);
    const { verdict, cases } = describeNoTestsOfTasks(judged, run.narrowedToTasks);
    if (cases) this.failing = [...(this.failing ?? []), ...listFailingTests(cases)];
    this.record(gate, verdict, { durationMs: outcome.durationMs });
  }

  /** A QA suite runs the tests of the tasks it verifies; set-up suites (no verified task) run whole. */
  private narrowToVerified(gate: GateDefinition): GateDefinition {
    const ids = (this.setup.request.related ?? []).map(task => task.id);
    return ids.length ? { ...gate, narrowedToTasks: ids } : gate;
  }

  private async runCommand(gate: GateDefinition): Promise<void> {
    const { judges, fingerprint, signal, request } = this.setup;
    const { outcome, cached } = await judges.runCommand(gate, fingerprint, signal);
    this.record(gate, judges.judgeCommand(gate, outcome, request.taskFiles), {
      durationMs: outcome.durationMs,
      cached,
    });
  }

  private record(gate: GateDefinition, verdict: GateVerdict, timing?: CheckTiming): void {
    const check = buildCheck(gate, verdict, timing);
    this.checks.push(check);
    this.setup.onCheck(check);
  }
}
