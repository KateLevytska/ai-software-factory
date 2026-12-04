// Pure gate logic (thesis 2.5.3): each gate judges one aspect of an agent result from data only
// (the result, the task, a file lookup, a parsed coverage report), so every verdict is
// reproducible and unit-tested without a toolchain. One module per gate under gates/.
export { GateOutcome, failGate, passGate, type GateVerdict } from './gates/verdict.ts';
export { checkOutputContract, type RunIdentity } from './gates/output-contract-gate.ts';
export { DEFAULT_FRONTEND_SCOPE, scopeGate, type ScopeRules } from './gates/scope-gate.ts';
export {
  SPEC_TS,
  type TestMatcher,
  type TraceFiles,
  type WorkspaceView,
} from './gates/trace-check.ts';
export { checkAcTrace, checkDomainTrace } from './gates/trace-gates.ts';
export {
  checkCoverage,
  parseIstanbul,
  parseLcov,
  type CoverageMap,
  type CoverageMeasure,
  type FileCoverage,
} from './gates/coverage-gate.ts';
export {
  judgeConventions,
  parseConventionFindings,
  type ConventionFinding,
} from './gates/conventions-gate.ts';
export {
  checkDefectEvidence,
  checkVerificationTrace,
  type DefectEvidence,
  type FailingTest,
  type TestMatch,
} from './gates/qa-gates.ts';
