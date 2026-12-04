// What the fake agent "runs" and "spends": its self-checks and first look per role, and the
// token figures of its turns (plausible numbers for the console, no model behind them).
import { AgentRole, GateOutcome } from '../../../../../packages/contracts/src/index.ts';

/** Gates the fake agent "runs" before finishing, per role (what a real agent does with Bash): [gate, command]. */
export const SELF_CHECKS: Readonly<
  Partial<Record<AgentRole, readonly (readonly [string, string])[]>>
> = {
  [AgentRole.FrontendAgent]: [
    ['build', 'npm run build'],
    ['tests', 'npm run test:ci'],
    ['conventions', 'npm run check:conventions'],
  ],
  [AgentRole.QaAgent]: [
    ['lint', 'npx eslint . && npx tsc --noEmit'],
    ['api-suite', 'npx playwright test --project=api'],
    ['e2e-suite', 'npx playwright test --project=e2e'],
  ],
  [AgentRole.BackendAgent]: [
    ['lint', 'npx eslint .'],
    ['typecheck', 'npx tsc --noEmit'],
    ['migrations', 'node scripts/migrate.ts check --test'],
    ['tests', 'npx vitest run --coverage'],
  ],
  [AgentRole.ProductAnalyst]: [['ac-testability', 'grep -nE "fast|easy|etc" docs/product/*.md']],
  [AgentRole.SolutionArchitect]: [
    ['contract-lint', 'npx @redocly/cli lint contracts/openapi.yaml'],
  ],
  [AgentRole.ReviewAgent]: [],
  [AgentRole.FrontendReviewer]: [],
  [AgentRole.BackendReviewer]: [],
  [AgentRole.QaReviewer]: [],
  [AgentRole.Designer]: [['brand-assets', 'grep -c "<svg" frontend/public/brand/*.svg']],
};

/**
 * The review rules a QA run that verified criteria with black-box tests reports in its selfCheck
 * (qa-agent io-contract, 01.12): what it checked against qa-review-standard before handing in.
 */
export const QA_REVIEW_SELF_CHECKS: readonly (readonly [string, string])[] = [
  ['QA-TRACE-04', 'every verified criterion names the test that proves it, and that test can fail'],
  ['QA-UI-04', 'screen checks assert what the approved mockup shows, by role and accessible name'],
  ['QA-API-02', 'each API test asserts the status, the body and the rule id of the contract'],
  ['QA-CQ-03', 'no helper or page object is defined again: the shared ones in support/ are used'],
];

/**
 * The review rules an executor reports in the selfCheck of a completed result (frontend and
 * backend io-contracts, 02.12): what it checked against its skills' checklists before handing in.
 */
export const EXECUTOR_REVIEW_SELF_CHECKS: Readonly<
  Partial<Record<AgentRole, readonly (readonly [string, string])[]>>
> = {
  [AgentRole.FrontendAgent]: [
    ['FE-UI-05', 'each component and screen compared with its template or mockup, point by point'],
    [
      'FE-CQ-05',
      'the shared components and helpers of the index are used, nothing is written twice',
    ],
    ['FE-TEXT-02', 'every control has an accessible name that contains its visible text'],
    [
      'FE-TEST-03',
      'each spec asserts the rendered DOM or the request and fails if the rule breaks',
    ],
  ],
  [AgentRole.BackendAgent]: [
    ['BE-CQ-05', 'the functions and test helpers of the index are used, nothing is written twice'],
    ['BE-DATA-04', 'each rule that must hold under concurrency is held by a constraint or a lock'],
    ['BE-ERR-02', 'each number and text of a request has the limit its column and contract give'],
    ['BE-TEST-03', 'a test races two requests for each such rule and asserts that one succeeds'],
  ],
};

/** The rows of those rules as a result carries them: checked, with what was checked. */
export function listExecutorReviewChecks(
  role: AgentRole
): { gate: string; outcome: GateOutcome; detail: string }[] {
  return (EXECUTOR_REVIEW_SELF_CHECKS[role] ?? []).map(([gate, detail]) => ({
    gate,
    outcome: GateOutcome.Pass,
    detail: `Checked against its checklists: ${detail}.`,
  }));
}

/** Where each role looks first (Glob); the frontend's app folder by default. */
export const FIRST_LOOK: Readonly<Partial<Record<AgentRole, string>>> = {
  [AgentRole.BackendAgent]: 'backend/src/**',
  [AgentRole.QaAgent]: 'qa/**',
  [AgentRole.ProductAnalyst]: 'docs/product/**',
  [AgentRole.SolutionArchitect]: 'docs/architecture/**, contracts/**',
};
export const DEFAULT_FIRST_LOOK = 'frontend/src/app/**';

/** Output tokens of each kind of turn. */
export const TURN_OUTPUT = {
  start: 600,
  readFeedback: 700,
  fix: 1800,
  look: 400,
  writeFile: 2200,
  handBack: 500,
  ask: 400,
  selfCheck: 300,
  readReviewed: 350,
  verdict: 900,
} as const;

/** Input and cache figures of a turn: the context is cached once, then read back each turn. */
export const TURN_USAGE = {
  input: 900,
  cacheReadPerTurn: 1800,
  cacheWriteAfterFirst: 1400,
} as const;
