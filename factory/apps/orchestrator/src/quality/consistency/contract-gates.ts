// solution-architect: the contract serves every use case (thesis 2.4.1) and the server enforces
// every rule the domain package gives it (thesis 2.3.3).
import type { ContractSummary, DataModel, Upstream } from '../../runtime/provider.ts';
import { failProblems, judgeProblems, type GateVerdict } from '../gates/verdict.ts';
import { findDuplicates, type DomainCatalog, type DomainRuleInfo } from './factory-knowledge.ts';
import { describeOperation } from './operations.ts';

type Operation = ContractSummary['operations'][number];
type Specification = NonNullable<Upstream['specification']>;

const NO_CONTRACT = 'the result has no contract';
const NO_SPECIFICATION = 'no approved specification to design for';
const UNAUTHORIZED = 401;
const CLIENT_ERRORS = { from: 400, to: 499 };
const CREATE = 'POST';
/** A test-support operation that creates a user of any role: `POST /test/users`. */
const TEST_USERS = /^\/test\/[^/]*(user|account)/i;
/** Any test-support operation: QA's way to set up a state through the API. */
const TEST_SUPPORT = /^\/test\//i;
/** A path that is test support by its name but not under /test/ (`/test-support/…`, `/qa-test/…`). */
const TEST_LIKE = /(^|\/)(?:test[-_][\w-]*|[\w-]*[-_]test)(\/|$)/i;
/** The operations that remove what tests made: the ids a test made, and everything marked as test data. */
const TEST_CLEANUP = {
  cleanup: /^\/test\/cleanup$/i,
  sweep: /^\/test\/sweep$/i,
};

const isClientError = (code: number): boolean =>
  code >= CLIENT_ERRORS.from && code <= CLIENT_ERRORS.to;

function checkOperation(
  operation: Operation,
  useCases: ReadonlySet<string>,
  catalog: DomainCatalog
): string[] {
  const name = describeOperation(operation);
  const purposeless = operation.useCases.length === 0 && !operation.support?.trim();
  // One prefix for all test support, the same in the contract, the backend and QA (run-8: /test-support/ and /test/).
  // Only test support has the one prefix; other support (a health check, serving media) keeps its path (run-9 A-01).
  const misplaced = TEST_LIKE.test(operation.path) && !TEST_SUPPORT.test(operation.path);
  return [
    ...(purposeless ? [`${name}: serves no use case and states no support purpose`] : []),
    ...(misplaced
      ? [`${name}: a support operation lives under /test/ (one prefix for all test support)`]
      : []),
    ...operation.useCases.filter(id => !useCases.has(id)).map(id => `${name}: unknown ${id}`),
    ...operation.rules
      .filter(rule => !catalog.has(rule))
      .map(rule => `${name}: ${rule} is not a rule of the domain package`),
  ];
}

/**
 * QA verifies from outside: an operation that needs a signed-in user (it declares 401) needs a
 * test-support way to create a user of any role, or QA can never sign in (run-3, case 41).
 */
function checkTestUsers(contract: ContractSummary): string[] {
  const secured = contract.operations.filter(operation => operation.errors.includes(UNAUTHORIZED));
  const createsUsers = contract.operations.some(
    operation => operation.method === CREATE && TEST_USERS.test(operation.path)
  );
  if (secured.length === 0 || createsUsers) return [];
  return [
    `${secured.length} operation(s) need a signed-in user (401), but no test-support operation creates one: add POST /test/users (a user of a given role, TEST_SUPPORT only, with a support purpose) so QA can verify them from outside`,
  ];
}

/**
 * Tests remove what they made: a contract whose test support creates data also deletes it for good
 * — `POST /test/cleanup` (the ids a test made, with what depends on them and their files) and
 * `POST /test/sweep` (everything marked as test data). Run-6 left tens of thousands of hotels and
 * 2.2 GB of photos behind (QA-DATA-07).
 */
function checkTestCleanup(contract: ContractSummary): string[] {
  const creates = contract.operations.some(
    operation => operation.method === CREATE && TEST_SUPPORT.test(operation.path)
  );
  if (!creates) return [];
  const has = (path: RegExp): boolean =>
    contract.operations.some(operation => operation.method === CREATE && path.test(operation.path));
  return [
    ...(has(TEST_CLEANUP.cleanup)
      ? []
      : [
          'test support creates data but nothing deletes it: add POST /test/cleanup (deletes for good the ids a test made, with their dependent rows and files; TEST_SUPPORT only)',
        ]),
    ...(has(TEST_CLEANUP.sweep)
      ? []
      : [
          'test support creates data but no sweep removes leftovers: add POST /test/sweep (deletes all data marked as test data — names starting "QA ", e-mails of the test domain; TEST_SUPPORT only)',
        ]),
  ];
}

/** Every use case is served by an operation (or by the client alone, with a reason); every operation serves one. */
export function checkContractCoverage(
  contract: ContractSummary | undefined,
  upstream: Upstream | undefined,
  catalog: DomainCatalog
): GateVerdict {
  if (!contract) return failProblems([NO_CONTRACT]);
  const spec = upstream?.specification;
  if (!spec) return failProblems([NO_SPECIFICATION]);
  const useCases = new Set(spec.useCases.map(useCase => useCase.id));
  const served = new Set(contract.operations.flatMap(operation => operation.useCases));
  const clientOnly = new Map(
    (contract.clientOnly ?? []).map(exclusion => [exclusion.useCase, exclusion.reason])
  );
  const problems = [
    ...findDuplicates(contract.operations.map(describeOperation)).map(
      name => `${name}: duplicate operation`
    ),
    ...contract.operations.flatMap(operation => checkOperation(operation, useCases, catalog)),
    ...checkTestUsers(contract),
    ...checkTestCleanup(contract),
    ...spec.useCases
      .filter(useCase => !served.has(useCase.id) && !clientOnly.get(useCase.id)?.trim())
      .map(useCase => `${useCase.id}: no operation serves it and it is not marked client-only`),
  ];
  return judgeProblems(
    problems,
    () =>
      `${contract.operations.length} operation(s) serve ${served.size} use case(s); ${clientOnly.size} client-only`
  );
}

/** The design the solution architect proposes: its contract and its data model. */
export interface SolutionDesign {
  readonly contract: ContractSummary | undefined;
  readonly dataModel: DataModel | undefined;
}

class RuleEnforcementCheck {
  private readonly contract: ContractSummary;
  private readonly dataModel: DataModel | undefined;

  constructor(contract: ContractSummary, dataModel: DataModel | undefined) {
    this.contract = contract;
    this.dataModel = dataModel;
  }

  /** A server rule is declared by an operation that answers its violation with a 4xx code. */
  checkServerRule(rule: DomainRuleInfo): string[] {
    const operations = this.contract.operations.filter(operation =>
      operation.rules.includes(rule.id)
    );
    if (operations.length === 0) return [`${rule.id}: no operation enforces it`];
    if (operations.some(operation => operation.errors.some(isClientError))) return [];
    return [
      `${rule.id}: ${operations.map(describeOperation).join(', ')} declare(s) no 4xx code for its violation`,
    ];
  }

  /** An atomic rule is held by a storage constraint, not by read-then-write. */
  checkAtomicRule(rule: DomainRuleInfo): string[] {
    const held = this.dataModel?.constraints.some(constraint => constraint.rules.includes(rule.id));
    return held ? [] : [`${rule.id}: atomic rule without a storage constraint in the data model`];
  }
}

/** The domain rules the specification relies on, as the catalog knows them. */
const findReliedRules = (spec: Specification, catalog: DomainCatalog): DomainRuleInfo[] =>
  [...new Set(spec.useCases.flatMap(useCase => useCase.rules))]
    .map(ruleId => catalog.get(ruleId))
    .filter((rule): rule is DomainRuleInfo => rule !== undefined);

/**
 * The server is the authority (thesis 2.3.3): every rule the domain package marks
 * "server" and the specification relies on is declared by an operation with a 4xx
 * code; every rule it marks "atomic" is held by a storage constraint.
 */
export function checkRuleEnforcement(
  design: SolutionDesign,
  upstream: Upstream | undefined,
  catalog: DomainCatalog
): GateVerdict {
  if (!design.contract) return failProblems([NO_CONTRACT]);
  const spec = upstream?.specification;
  if (!spec) return failProblems([NO_SPECIFICATION]);
  const check = new RuleEnforcementCheck(design.contract, design.dataModel);
  const relied = findReliedRules(spec, catalog);
  const server = relied.filter(rule => rule.server);
  const atomic = relied.filter(rule => rule.atomic);
  const problems = relied.flatMap(rule => [
    ...(rule.server ? check.checkServerRule(rule) : []),
    ...(rule.atomic ? check.checkAtomicRule(rule) : []),
  ]);
  return judgeProblems(
    problems,
    () =>
      `${server.length} server rule(s) declared by operations, ${atomic.length} atomic rule(s) held by constraints`
  );
}
