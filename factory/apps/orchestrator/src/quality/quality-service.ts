// Quality Service (thesis 2.5.3, 3.3): judges an agent result independently of the agent's own
// selfCheck by running the gates of the role's validation.yaml.
//
//  - WorkspaceQualityService runs them for real against the role's layer of the product workspace.
//  - ArtifactQualityService judges artifacts and reviews with the consistency gates.
//  - ScriptedQualityService keeps the deterministic demo: outcomes are scripted per task and
//    attempt, nothing is executed (fake provider, unit tests).
export {
  QualityMode,
  type GateCheck,
  type QualityReport,
  type QualityRequest,
  type QualityService,
  type ScriptedFailure,
} from './service/quality-report.ts';
export {
  ScriptedQualityService,
  type ScriptedQualityOptions,
} from './service/scripted-quality-service.ts';
export {
  WorkspaceQualityService,
  type WorkspaceQualityOptions,
} from './service/workspace-quality-service.ts';
export {
  ArtifactQualityService,
  type ArtifactQualityOptions,
} from './service/artifact-quality-service.ts';
