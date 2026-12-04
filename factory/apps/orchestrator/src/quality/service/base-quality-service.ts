// What every Quality Service shares: the role's validation (validation.yaml) and output contract
// (io-contract.json), read again for every run so a changed Factory applies at once, the
// contract and trace gates, and the scripted failures of the demo.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AgentRole, GateOutcome } from '../../../../../packages/contracts/src/index.ts';
import { GateId, type GateDefinition, type RoleValidation } from '../gate-config.ts';
import {
  checkAcTrace,
  checkDomainTrace,
  checkOutputContract,
  checkVerificationTrace,
  type GateVerdict,
  type TraceFiles,
} from '../gates.ts';
import type { Schema } from '../json-schema.ts';
import type {
  GateCheck,
  QualityMode,
  QualityReport,
  QualityRequest,
  QualityService,
  ScriptedFailure,
} from './quality-report.ts';

const readContract = (factoryRoot: string, role: AgentRole): Schema | null => {
  const file = join(factoryRoot, 'factory', 'core', 'agents', role, 'io-contract.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Schema) : null;
};

/** QA verifying one task in TESTING: its task is a view of the verified one, with no criteria of its own. */
const isVerifyingItself = (request: QualityRequest): boolean =>
  request.task.role === AgentRole.QaAgent &&
  Boolean(request.task.verifies?.includes(request.task.id));

export abstract class BaseQualityService implements QualityService {
  abstract readonly mode: QualityMode;
  readonly role: AgentRole;
  readonly maxAutoRework: number;
  readonly review: boolean;
  protected readonly factoryRoot: string;
  protected validation: RoleValidation;
  protected contract: Schema | null;

  /** `validation`: the role's gates when the service starts (children read them before they exist). */
  constructor(factoryRoot: string, role: AgentRole, validation: RoleValidation) {
    this.factoryRoot = factoryRoot;
    this.role = role;
    this.validation = validation;
    this.contract = readContract(factoryRoot, role);
    this.maxAutoRework = this.validation.maxAutoRework;
    this.review = this.validation.review;
  }

  abstract evaluate(
    request: QualityRequest,
    onCheck: (check: GateCheck) => void,
    signal: AbortSignal
  ): Promise<QualityReport>;

  /** The role's gates as the Factory defines them now. */
  protected abstract readValidation(): RoleValidation;

  /** Each run is judged by the Factory as it is now (a changed validation.yaml or io-contract applies at once). */
  protected reloadFactory(): void {
    this.validation = this.readValidation();
    this.contract = readContract(this.factoryRoot, this.role);
  }

  protected judgeContract({ task, runId, result }: QualityRequest): GateVerdict {
    if (!this.contract) return { outcome: GateOutcome.Fail, detail: 'io-contract.json not found' };
    return checkOutputContract(result, this.contract, { taskId: task.id, runId });
  }

  /** Trace gates by id: what the task itself, its domain rules or (QA) the verified tasks need. */
  protected judgeTrace(
    gate: GateDefinition,
    request: QualityRequest,
    files: TraceFiles
  ): GateVerdict {
    const { task, result, related } = request;
    if (gate.id === GateId.VerificationTrace)
      return checkVerificationTrace(related ?? [], result, files);
    if (gate.id === GateId.DomainTrace) return checkDomainTrace(task, result, files);
    // `verified` is its trace, checked by verification-trace. A second trace against a criterion that
    // does not exist only made QA fail on its own report (run-3, T-01: 11 tests passed, 3 QA runs lost).
    if (isVerifyingItself(request))
      return {
        outcome: GateOutcome.Pass,
        detail: 'the verified task is traced by verification-trace',
      };
    return checkAcTrace(task, result, files);
  }

  /** The demo's scripted failure of this attempt, if any. */
  protected findScriptedFailure(
    failures: Readonly<Record<string, ScriptedFailure>> | undefined,
    request: QualityRequest
  ): ScriptedFailure | null {
    const scripted = failures?.[request.task.id];
    return scripted?.attempts.includes(request.attempt) ? scripted : null;
  }
}

export const failScripted = (failure: ScriptedFailure): GateVerdict => ({
  outcome: GateOutcome.Fail,
  detail: `${failure.detail} (scripted)`,
});
