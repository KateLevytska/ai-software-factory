// The deterministic demo (fake provider, unit tests): the data gates run for real, every command
// gate passes unless the task's scripted failure names it for this attempt; nothing is executed.
import { GateOutcome } from '../../../../../packages/contracts/src/index.ts';
import type { AgentRole } from '../../../../../packages/contracts/src/index.ts';
import {
  GateKind,
  selectGates,
  readRoleValidation,
  readStackProfile,
  type GateDefinition,
  type RoleValidation,
  type StackProfile,
} from '../gate-config.ts';
import { checkDefectEvidence, scopeGate, type GateVerdict } from '../gates.ts';
import { BaseQualityService, failScripted } from './base-quality-service.ts';
import {
  buildCheck,
  buildReport,
  QualityMode,
  type GateCheck,
  type QualityReport,
  type QualityRequest,
  type ScriptedFailure,
} from './quality-report.ts';
import { readScope, readTestMatcher } from './stack-scope.ts';

export interface ScriptedQualityOptions {
  readonly factoryRoot: string;
  readonly role: AgentRole;
  readonly stack: string;
  /** taskId → scripted failure (demo backlog). */
  readonly scriptedFailures: Readonly<Record<string, ScriptedFailure>>;
}

const SCRIPTED_PASS: GateVerdict = { outcome: GateOutcome.Pass, detail: 'ok (scripted)' };

export class ScriptedQualityService extends BaseQualityService {
  readonly mode = QualityMode.Scripted;
  private readonly stack: StackProfile;
  private readonly scriptedFailures: Readonly<Record<string, ScriptedFailure>>;

  constructor(options: ScriptedQualityOptions) {
    const stack = readStackProfile(options.factoryRoot, options.stack);
    super(
      options.factoryRoot,
      options.role,
      readRoleValidation({ factoryRoot: options.factoryRoot, role: options.role, stack })
    );
    this.stack = stack;
    this.scriptedFailures = options.scriptedFailures;
  }

  protected readValidation(): RoleValidation {
    return readRoleValidation({
      factoryRoot: this.factoryRoot,
      role: this.role,
      stack: this.stack,
    });
  }

  async evaluate(
    request: QualityRequest,
    onCheck: (check: GateCheck) => void
  ): Promise<QualityReport> {
    const failure = this.findScriptedFailure(this.scriptedFailures, request);
    const checks = selectGates(this.validation, request.task.kind, request.gateKinds).map(gate =>
      buildCheck(gate, this.judgeGate(gate, request, failure))
    );
    for (const check of checks) onCheck(check);
    return buildReport(checks, request.result);
  }

  private judgeGate(
    gate: GateDefinition,
    request: QualityRequest,
    failure: ScriptedFailure | null
  ): GateVerdict {
    if (gate.kind === GateKind.Schema && this.contract) return this.judgeContract(request);
    if (gate.kind === GateKind.Trace)
      return this.judgeTrace(gate, request, { isTest: readTestMatcher(this.stack) });
    if (gate.kind === GateKind.Defects)
      return checkDefectEvidence(request.related ?? [], request.result, { failing: null });
    if (gate.kind === GateKind.Diff) return scopeGate(request.result, readScope(this.stack));
    return failure && gate.id === failure.gate ? failScripted(failure) : SCRIPTED_PASS;
  }
}
