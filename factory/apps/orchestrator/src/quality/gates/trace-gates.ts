// ac-trace and domain-trace: every AC of the task is covered, implemented in existing code and
// verified by an existing test; every domain rule it touches is named by one of its tests.
import { AcCoverage } from '../../runtime/agent-values.ts';
import type { Task } from '../../../../../packages/contracts/src/index.ts';
import type { AgentResult } from '../../runtime/provider.ts';
import { passGate, type GateVerdict } from './verdict.ts';
import { TraceCheck, type TraceFiles } from './trace-check.ts';

type AcEntry = AgentResult['acTrace'][number];
type Criterion = Task['acceptanceCriteria'][number];
type RuleEntry = NonNullable<AgentResult['domainRules']>[number];

/** A criterion only the running product can show; unit tests cover it as far as they reach, QA the rest. */
const QA_VERIFIED = 'qa';
/**
 * Whether a test file names a domain rule the one way every stage does (skill ac-traceability):
 * a tag in a test title (`… @BKG-INV-001`) or pytest's marker (`rule("BKG-INV-001")`). An id
 * in a comment or an import does not count (run-8: a wrong tag passed, nobody looked at the form).
 */
function namesRule(text: string, ruleId: string): boolean {
  return text.includes(`@${ruleId}`) || new RegExp(`rule\\(\\s*['"]${ruleId}['"]`).test(text);
}

/** A test of any JS/TS stack, whatever the layer's own naming. */
const ANY_TEST = /\.(spec|test)\.[cm]?[jt]sx?$/;

class AcTraceCheck extends TraceCheck {
  check(task: Pick<Task, 'acceptanceCriteria'>, result: Pick<AgentResult, 'acTrace'>): GateVerdict {
    const expected = new Set(task.acceptanceCriteria.map(ac => ac.id));
    for (const ac of task.acceptanceCriteria)
      this.checkCriterion(
        ac,
        result.acTrace.find(entry => entry.acId === ac.id)
      );
    for (const entry of result.acTrace.filter(candidate => !expected.has(candidate.acId)))
      this.report(`${entry.acId}: not an AC of this task`);
    const tests = new Set(result.acTrace.flatMap(entry => entry.tests));
    return this.judge(() => `${expected.size} AC covered by ${tests.size} test file(s)`);
  }

  private checkCriterion(ac: Criterion, entry: AcEntry | undefined): void {
    if (!entry) return this.report(`${ac.id}: missing from acTrace`);
    const byQa = ac.verifiedBy === QA_VERIFIED;
    if (entry.status !== AcCoverage.Covered && !(byQa && entry.status === AcCoverage.Partial))
      this.report(`${ac.id}: status ${entry.status}`);
    if (entry.tests.length === 0 && !byQa) this.report(`${ac.id}: no test`);
    for (const test of entry.tests) this.checkTestFile(ac.id, test);
    for (const code of entry.code.filter(path => this.isMissing(path)))
      this.report(`${ac.id}: code ${code} does not exist`);
  }
}

class DomainTraceCheck extends TraceCheck {
  check(
    task: Pick<Task, 'domainRules'>,
    result: Pick<AgentResult, 'domainRules' | 'acTrace' | 'verified'>
  ): GateVerdict {
    if (task.domainRules.length === 0) return passGate('no domain rules in this task');
    const reported = result.domainRules ?? [];
    // The verified task's own tests (QA, outcome internal) count too.
    const traced = result.acTrace.flatMap(entry => entry.tests);
    // QA verifying a task with no endpoint yet (a schema) names that task's own tests for its
    // internal criteria: a rule they name is traced without a domainRules entry (run-4, case 9).
    const verifiedTests = (result.verified ?? []).flatMap(entry => entry.tests);
    for (const ruleId of task.domainRules)
      this.checkRule(
        ruleId,
        reported.find(entry => entry.ruleId === ruleId),
        { traced, verifiedTests }
      );
    return this.judge(
      () => `${task.domainRules.length} rule(s) traced to tests: ${task.domainRules.join(', ')}`
    );
  }

  private checkRule(
    ruleId: string,
    entry: RuleEntry | undefined,
    reach: { readonly traced: readonly string[]; readonly verifiedTests: readonly string[] }
  ): void {
    const { traced, verifiedTests } = reach;
    if (!entry || entry.where.length === 0) {
      if (this.workspace && verifiedTests.some(test => namesRule(this.readText(test), ruleId)))
        return;
      return this.report(`${ruleId}: not reported in domainRules`);
    }
    if (!this.workspace) return;
    const missing = entry.where.filter(path => this.isMissing(path));
    if (missing.length) this.report(`${ruleId}: ${missing.join(', ')} does not exist`);
    const tests = new Set([
      ...entry.where.filter(path => this.isTest(path) || ANY_TEST.test(path)),
      ...traced,
    ]);
    if (![...tests].some(test => namesRule(this.readText(test), ruleId)))
      this.report(`${ruleId}: no test names the rule as a tag in its title (… @${ruleId})`);
  }
}

/** Every AC of the task is covered, implemented in existing code and verified by an existing spec. */
export function checkAcTrace(
  task: Pick<Task, 'acceptanceCriteria'>,
  result: Pick<AgentResult, 'acTrace'>,
  files?: TraceFiles
): GateVerdict {
  return new AcTraceCheck(files).check(task, result);
}

/**
 * Every domain rule the task touches is reported by the agent and named by at
 * least one of its tests (stack conventions: the test carries the rule id, e.g.
 * it('F-04 AC-2: … @BKG-INV-003') or @pytest.mark.rule("BKG-INV-003")), so a domain
 * invariant cannot pass review untested.
 */
export function checkDomainTrace(
  task: Pick<Task, 'domainRules'>,
  result: Pick<AgentResult, 'domainRules' | 'acTrace' | 'verified'>,
  files?: TraceFiles
): GateVerdict {
  return new DomainTraceCheck(files).check(task, result);
}
