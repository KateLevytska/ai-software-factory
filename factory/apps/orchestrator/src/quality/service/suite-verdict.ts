// A test suite of the QA role: assertion failures are findings (they become defects), but a
// missing report or tests that error in their own setup mean the QA work is broken.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { GateOutcome } from '../../../../../packages/contracts/src/index.ts';
import { extractFailure, type CommandOutcome } from '../command.ts';
import type { FailingTest, GateVerdict } from '../gates.ts';
import { parseJUnit, TestOutcome, type TestCase } from '../junit.ts';

export interface SuiteVerdict {
  readonly verdict: GateVerdict;
  /** The suite's test cases; null when it produced no report to read. */
  readonly cases: TestCase[] | null;
}

const MS_PER_SECOND = 1000;
/** A report written up to this long before the command started still counts as its own (clock skew). */
const FRESHNESS_MS = 1000;
const NAMED_FINDINGS = 5;

/** A command that did not finish: stopped, or out of time. */
export function judgeUnfinished(outcome: CommandOutcome): GateVerdict | null {
  if (outcome.aborted) return { outcome: GateOutcome.Skipped, detail: 'stopped' };
  if (outcome.timedOut)
    return {
      outcome: GateOutcome.Fail,
      detail: `timed out after ${Math.round(outcome.durationMs / MS_PER_SECOND)} s`,
    };
  return null;
}

/** Whether the JUnit report was written by this run of the command. */
const isFresh = (file: string, outcome: CommandOutcome): boolean =>
  existsSync(file) && statSync(file).mtimeMs >= Date.now() - outcome.durationMs - FRESHNESS_MS;

/**
 * Errors that are the environment's, not the tests' (run-8, G04): the product did not answer, or a
 * whole file ran out of time under load. They were counted as QA bugs and cost QA a full new run.
 */
export enum SuiteTrouble {
  Unreachable = 'could not reach the product',
  OutOfTime = 'ran out of time',
}
const UNREACHABLE = /ECONNREFUSED|ECONNRESET|socket hang up|ERR_CONNECTION_(?:REFUSED|RESET)/;
const OUT_OF_TIME = /Test timeout of \d+ms exceeded/;
const ENVIRONMENT_NOTE = 'the environment, not a QA bug';
/**
 * A test that errored because the product answered 5xx (a set-up request, a cleanup) found a
 * product defect: QA's code did what the skill asks, the server failed (run-11, B-13: the same
 * 500 of /test/cleanup counted eight times as a QA bug before the developer saw it).
 */
const PRODUCT_FAULT =
  /\banswered 5\d\d\b|"status":\s*5\d\d\b|Received:\s*5\d\d\b|\b5\d\d (?:Internal Server Error|Bad Gateway|Service Unavailable|Gateway Timeout)\b/;
const PRODUCT_FAULT_NOTE =
  'errored on a 5xx of the product: a product defect, reported like a failure';

/** Whether a test errored on the product's own 5xx rather than on its own code. */
export const isProductFault = (testCase: TestCase): boolean =>
  testCase.outcome === TestOutcome.Error && PRODUCT_FAULT.test(testCase.message);

/** The environment's trouble when every errored test shows it; null when any is the test's own. */
function classifyTrouble(errors: readonly TestCase[]): SuiteTrouble | null {
  const messages = errors.map(error => error.message);
  if (!messages.every(message => UNREACHABLE.test(message) || OUT_OF_TIME.test(message)))
    return null;
  return messages.some(message => UNREACHABLE.test(message))
    ? SuiteTrouble.Unreachable
    : SuiteTrouble.OutOfTime;
}

/** The trouble a failed suite check names, read back from its detail. */
export function findSuiteTrouble(details: readonly string[]): SuiteTrouble | null {
  return (
    Object.values(SuiteTrouble).find(trouble =>
      details.some(detail => detail.includes(`they ${trouble} (${ENVIRONMENT_NOTE})`))
    ) ?? null
  );
}

/** Tests that errored in their own setup: a QA bug, not a finding — unless the environment caused it. */
function judgeErrors(errors: readonly TestCase[]): GateVerdict {
  const named = errors.slice(0, NAMED_FINDINGS).map(error => `${error.name}: ${error.message}`);
  const trouble = classifyTrouble(errors);
  const why = trouble ? `they ${trouble} (${ENVIRONMENT_NOTE})` : 'a QA bug, not a finding';
  return {
    outcome: GateOutcome.Fail,
    detail: `${errors.length} test(s) errored (${why}): ${named.join('; ')}`,
    findings: errors.map(error => ({ test: error.name, message: error.message })),
  };
}

function judgeCases(cases: readonly TestCase[]): GateVerdict {
  const failed = cases.filter(isFinding);
  const faults = failed.filter(isProductFault).length;
  const passed = cases.filter(testCase => testCase.outcome === TestOutcome.Passed).length;
  const named = failed.slice(0, NAMED_FINDINGS).map(testCase => testCase.name);
  return {
    outcome: GateOutcome.Pass,
    detail: `${passed} passed, ${failed.length} failed${faults ? ` (${faults} ${PRODUCT_FAULT_NOTE})` : ''}${failed.length ? ` (findings: ${named.join(', ')})` : ''}`,
    ...(failed.length
      ? { findings: failed.map(testCase => ({ test: testCase.name, message: testCase.message })) }
      : {}),
  };
}

/**
 * `report`: the suite's JUnit file (absolute), null when the gate configures none. `expectsTests`:
 * QA verified some criterion with a black-box test; without one (every criterion internal or
 * deferred, e.g. a schema task with no endpoint yet) an empty suite is right (run-4, case 9).
 */
export function judgeSuite(
  outcome: CommandOutcome,
  report: { readonly file: string | null; readonly name: string },
  expectsTests = true
): SuiteVerdict {
  const unfinished = judgeUnfinished(outcome);
  if (unfinished) return { verdict: unfinished, cases: null };
  if (!report.file || !isFresh(report.file, outcome))
    return {
      verdict: {
        outcome: GateOutcome.Fail,
        detail: `no fresh JUnit report ${report.name}; exit ${String(outcome.exitCode)}: ${extractFailure(outcome.output)}`,
      },
      cases: null,
    };
  const cases = parseJUnit(readFileSync(report.file, 'utf8'));
  if (cases.length === 0 && !expectsTests)
    return {
      verdict: {
        outcome: GateOutcome.Pass,
        detail: 'no black-box test to run: every verified criterion is internal or deferred',
      },
      cases,
    };
  if (cases.length === 0)
    return { verdict: { outcome: GateOutcome.Fail, detail: 'the suite ran no tests' }, cases };
  const errors = cases.filter(
    testCase => testCase.outcome === TestOutcome.Error && !isProductFault(testCase)
  );
  return { verdict: errors.length ? judgeErrors(errors) : judgeCases(cases), cases };
}

/** The assertion failures of a suite, for the defect-evidence gate. */
/** A failure of an assertion, or an error on the product's 5xx: either is a finding QA reports. */
const isFinding = (testCase: TestCase): boolean =>
  testCase.outcome === TestOutcome.Failed || isProductFault(testCase);

export const listFailingTests = (cases: readonly TestCase[]): FailingTest[] =>
  cases.filter(isFinding).map(testCase => ({ name: testCase.name, message: testCase.message }));
