// Why a task went back or stopped, and whose problem it is (run-4, cases 42 and 47): the cause
// of every REWORK and BLOCKED is one of ten categories, grouped by who has to act. Only the
// agent's own mistakes are the agent's attempts; the rest are measured apart, so the metrics
// can tell a better agent from a better Factory.
import { AgentRole } from '../../../../packages/contracts/src/index.ts';

export enum ReturnCategory {
  SpecAmbiguity = 'SPEC_AMBIGUITY',
  ArchitectureConflict = 'ARCHITECTURE_CONFLICT',
  ConventionConflict = 'CONVENTION_CONFLICT',
  ImplementationDefect = 'IMPLEMENTATION_DEFECT',
  TestDefect = 'TEST_DEFECT',
  QaEnvironment = 'QA_ENVIRONMENT',
  FactoryDefect = 'FACTORY_DEFECT',
  DependencyBlocked = 'DEPENDENCY_BLOCKED',
  HumanDecisionRequired = 'HUMAN_DECISION_REQUIRED',
  BudgetOrTimeout = 'BUDGET_OR_TIMEOUT',
}

/** Who has to act on a return: the agent itself, the Factory, its environment or a person. */
export enum ReturnSource {
  Agent = 'agent',
  Factory = 'factory',
  Environment = 'environment',
  Human = 'human',
}

export const SOURCE_OF: Readonly<Record<ReturnCategory, ReturnSource>> = {
  [ReturnCategory.ImplementationDefect]: ReturnSource.Agent,
  [ReturnCategory.TestDefect]: ReturnSource.Agent,
  [ReturnCategory.FactoryDefect]: ReturnSource.Factory,
  [ReturnCategory.ConventionConflict]: ReturnSource.Factory,
  [ReturnCategory.QaEnvironment]: ReturnSource.Environment,
  [ReturnCategory.BudgetOrTimeout]: ReturnSource.Environment,
  [ReturnCategory.SpecAmbiguity]: ReturnSource.Human,
  [ReturnCategory.ArchitectureConflict]: ReturnSource.Human,
  [ReturnCategory.HumanDecisionRequired]: ReturnSource.Human,
  [ReturnCategory.DependencyBlocked]: ReturnSource.Human,
};

/** The first word of a cause: `environment: provider limit` → `environment`. */
const readCauseKind = (cause: string): string => cause.split(':')[0]?.trim() ?? '';

// A product's HTTP 429 (a sign-in lockout) in a reason is the product's, not a limit (run-6, B-02).
const LIMIT_OR_BUDGET = /\blimit\b|budget|timed? ?out|overloaded|api error:? ?429/i;
/** QA stopped by its budget or the provider (testing-step), not by what its tests found. */
const QA_STOPPED = /QA budget \$|the agent provider refused/i;
const MERGE_FAILED = /merge into main failed|^factory \(merge\)/i;
const REVIEWER_FAILED = /^review agent output invalid|QA review report is invalid/i;
const CHECK_DISPUTED = /check is wrong|waiv/i;
const QA_INVALID = /QA could not verify|did not produce valid tests/;
const TO_ANALYST = new RegExp(AgentRole.ProductAnalyst);
const TO_ARCHITECT = new RegExp(AgentRole.SolutionArchitect);

/** The category of a gate, review or QA verdict: the agent's work, unless the Factory failed it. */
function classifyVerdict(reason: string, kind: string): ReturnCategory {
  if (MERGE_FAILED.test(reason)) return ReturnCategory.FactoryDefect;
  if (REVIEWER_FAILED.test(reason)) return ReturnCategory.FactoryDefect;
  if (kind === 'qa' && QA_STOPPED.test(reason)) return ReturnCategory.BudgetOrTimeout;
  if (kind === 'qa' && QA_INVALID.test(reason)) return ReturnCategory.TestDefect;
  return ReturnCategory.ImplementationDefect;
}

function classifyHandback(reason: string): ReturnCategory {
  if (TO_ANALYST.test(reason)) return ReturnCategory.SpecAmbiguity;
  return TO_ARCHITECT.test(reason)
    ? ReturnCategory.ArchitectureConflict
    : ReturnCategory.HumanDecisionRequired;
}

const CLASSIFY_BY_KIND: Readonly<Record<string, (reason: string, kind: string) => ReturnCategory>> =
  {
    quality: classifyVerdict,
    review: classifyVerdict,
    qa: classifyVerdict,
    agent: classifyVerdict,
    handback: classifyHandback,
    environment: reason =>
      LIMIT_OR_BUDGET.test(reason) ? ReturnCategory.BudgetOrTimeout : ReturnCategory.QaEnvironment,
    factory: () => ReturnCategory.FactoryDefect,
    recovery: () => ReturnCategory.FactoryDefect,
    dependencies: () => ReturnCategory.DependencyBlocked,
  };

/**
 * The category of a return from its cause (`quality`, `review`, `qa: defects`, `environment: …`,
 * `human: …`) and its reason. A person's decision is the person's; a disputed check is the
 * Factory's (its convention conflicts with the contract or the code it judges).
 */
export function classifyReturn(cause: string, reason: string): ReturnCategory {
  const kind = readCauseKind(cause);
  if (kind === 'human')
    return CHECK_DISPUTED.test(cause) || CHECK_DISPUTED.test(reason)
      ? ReturnCategory.ConventionConflict
      : ReturnCategory.HumanDecisionRequired;
  const classify = CLASSIFY_BY_KIND[kind];
  return classify ? classify(reason, kind) : ReturnCategory.FactoryDefect;
}

/** Category and source of a return, as the events record them. */
export function describeReturn(
  cause: string,
  reason: string
): { readonly category: ReturnCategory; readonly source: ReturnSource } {
  const category = classifyReturn(cause, reason);
  return { category, source: SOURCE_OF[category] };
}
