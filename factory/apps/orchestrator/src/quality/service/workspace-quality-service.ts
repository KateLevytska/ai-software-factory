// The Quality Service of the executor roles: it runs the gates of the role's validation.yaml for
// real against the role's layer of the product workspace (frontend/, backend/, qa/): schema,
// scope, AC and domain-rule traceability, then the stack commands (build or typecheck, lint,
// format, migrations, tests with coverage, convention and contract checks).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  GateOutcome,
  type AgentRole,
  type Task,
} from '../../../../../packages/contracts/src/index.ts';
import type { AgentResult } from '../../runtime/provider.ts';
import { extractFailure, runCommand, type CommandOutcome } from '../command.ts';
import {
  GateId,
  GateKind,
  selectGates,
  readRoleValidation,
  readStackProfile,
  type GateDefinition,
  type RoleValidation,
  type StackProfile,
} from '../gate-config.ts';
import {
  judgeConventions,
  checkCoverage,
  parseConventionFindings,
  scopeGate,
  type GateVerdict,
} from '../gates.ts';
import { BaseQualityService } from './base-quality-service.ts';
import {
  GateEvaluation,
  narrowToTasks,
  narrowToTests,
  type CommandRun,
  type WorkspaceJudges,
} from './gate-evaluation.ts';
import {
  buildCheck,
  buildReport,
  QualityMode,
  type GateCheck,
  type QualityReport,
  type QualityRequest,
} from './quality-report.ts';
import { readScope, readTestMatcher } from './stack-scope.ts';
import { judgeUnfinished } from './suite-verdict.ts';
import { WorkspaceFiles } from './workspace-files.ts';

export interface WorkspaceQualityOptions {
  readonly factoryRoot: string;
  readonly role: AgentRole;
  readonly stack: string;
  /** Absolute path of the layer root in the product repository (stack paths.root), e.g. …/frontend or …/backend. */
  readonly layerRoot: string;
  /** Values for ${project.*} placeholders (contract path …). */
  readonly project?: Record<string, string>;
  /** Per-command time limit. */
  readonly commandTimeoutMs?: number;
  /** Reuse command outcomes while the workspace content is unchanged (default true). */
  readonly reuseUnchanged?: boolean;
  /** Overrides of stack commands by gate id (tests of the service itself). */
  readonly commandOverrides?: Readonly<Record<string, string>>;
}

const MS_PER_SECOND = 1000;
const DEFAULT_COMMAND_TIMEOUT_MS = 900_000; // 15 min
const DEFAULT_COVERAGE = 80;
/** The task a gate's command judges: its title, description and criteria, one per line. */
const TASK_TEXT_ENV = 'FACTORY_TASK_TEXT';
const describeTaskText = (task: Task): string =>
  [task.title, task.description, ...task.acceptanceCriteria.map(ac => ac.text)].join('\n');
const COVERAGE_SETTING = 'coverageNewFiles';
/** The convention checker has a machine-readable mode; it gives precise findings. */
const CONVENTION_CHECKER = /checks\/run\.mjs/;
const JSON_FLAG = '--json';
const NO_COVERAGE =
  'no coverage report (coverage/**/coverage-final.json or lcov.info); the tests command must write a json or lcov report under coverage/';

/** A suite's command narrowed to the defects' tests after a fix, or to the verified tasks' tests. */
function narrowCommand(base: string, gate: GateDefinition): string {
  if (gate.narrowedTo?.length) return narrowToTests(base, gate.narrowedTo);
  if (gate.narrowedToTasks?.length) return narrowToTasks(base, gate.narrowedToTasks);
  return base;
}

export class WorkspaceQualityService extends BaseQualityService {
  readonly mode = QualityMode.Workspace;
  private readonly options: WorkspaceQualityOptions;
  private readonly stack: StackProfile;
  private readonly cache = new Map<string, CommandOutcome>();
  /** The files of the evaluation in progress (the run's worktree, or the configured root). */
  private files: WorkspaceFiles;
  /** Commands share one working tree: evaluations run one at a time. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(options: WorkspaceQualityOptions) {
    if (!existsSync(options.layerRoot))
      throw new Error(`${options.role}: workspace ${options.layerRoot} does not exist`);
    const stack = readStackProfile(options.factoryRoot, options.stack);
    super(options.factoryRoot, options.role, readRoleValidation({ ...options, stack }));
    this.options = options;
    this.stack = stack;
    this.files = new WorkspaceFiles(options.layerRoot, stack.root);
  }

  get gates(): readonly GateDefinition[] {
    return this.validation.gates;
  }

  protected readValidation(): RoleValidation {
    const { factoryRoot, role, project } = this.options;
    return readRoleValidation({
      factoryRoot,
      role,
      stack: this.stack,
      ...(project ? { project } : {}),
    });
  }

  evaluate(
    request: QualityRequest,
    onCheck: (check: GateCheck) => void,
    signal: AbortSignal
  ): Promise<QualityReport> {
    const next = this.queue.then(() => this.evaluateNow(request, onCheck, signal));
    this.queue = next.catch(() => undefined);
    return next;
  }

  /** Content fingerprint of the workspace sources (paths, sizes, mtimes). */
  computeFingerprint(): string {
    return this.files.computeFingerprint();
  }

  /** Newest coverage report under <layer>/coverage: Istanbul JSON or lcov. */
  readCoverage() {
    return this.files.readCoverage();
  }

  private async evaluateNow(
    request: QualityRequest,
    onCheck: (check: GateCheck) => void,
    signal: AbortSignal
  ): Promise<QualityReport> {
    this.reloadFactory();
    const layerRoot = request.root ? join(request.root, this.stack.root) : this.options.layerRoot;
    this.files = new WorkspaceFiles(layerRoot, this.stack.root);
    if (!existsSync(layerRoot)) return this.reportMissingWorkspace(request.result, layerRoot);
    const evaluation = new GateEvaluation({
      judges: this.createJudges(request.task),
      request,
      fingerprint: this.options.reuseUnchanged === false ? null : this.files.computeFingerprint(),
      onCheck,
      signal,
    });
    for (const gate of selectGates(this.validation, request.task.kind, request.gateKinds))
      await evaluation.runGate(gate);
    return buildReport(evaluation.checks, request.result);
  }

  private reportMissingWorkspace(result: AgentResult, layerRoot: string): QualityReport {
    const workspace: GateDefinition = {
      id: 'workspace',
      kind: GateKind.Command,
      description: 'workspace',
      blocking: true,
      needs: [],
    };
    return buildReport(
      [buildCheck(workspace, { outcome: GateOutcome.Fail, detail: `${layerRoot} does not exist` })],
      result
    );
  }

  /** What a GateEvaluation asks of the service: its judges, bound to the evaluation's files. */
  private createJudges(task: Task): WorkspaceJudges {
    const isTest = readTestMatcher(this.stack);
    return {
      judgeContract: request => this.judgeContract(request),
      judgeTrace: (gate, request) =>
        this.judgeTrace(gate, request, { workspace: this.files.createView(), isTest }),
      judgeScope: result => scopeGate(result, readScope(this.stack)),
      judgeCoverage: (gate, result) => this.judgeCoverage(gate, result),
      judgeCommand: (gate, outcome, taskFiles) => this.judgeCommand(gate, outcome, taskFiles),
      runCommand: (gate, fingerprint, signal) =>
        this.runGateCommand(gate, { fingerprint, signal, task }),
      findSuiteReport: gate => (gate.report ? join(this.files.layerRoot, gate.report) : null),
    };
  }

  /**
   * Runs a gate's command in the layer. A stack check that judges the task's own scope reads it
   * from FACTORY_TASK_TEXT (design-system: the components a build task names); a result is reused
   * only for the same task, command and sources.
   */
  private async runGateCommand(
    gate: GateDefinition,
    run: { readonly fingerprint: string | null; readonly signal: AbortSignal; readonly task: Task }
  ): Promise<CommandRun> {
    const { fingerprint, signal, task } = run;
    const command = this.buildCommand(gate);
    const key = fingerprint ? `${gate.id}|${task.id}|${command}|${fingerprint}` : null;
    const hit = key ? this.cache.get(key) : undefined;
    if (hit) return { outcome: hit, cached: true };
    const outcome = await runCommand(command, {
      cwd: this.files.layerRoot,
      timeoutMs: this.options.commandTimeoutMs ?? DEFAULT_COMMAND_TIMEOUT_MS,
      signal,
      env: { [TASK_TEXT_ENV]: describeTaskText(task) },
    });
    if (key && !outcome.aborted && !outcome.timedOut) this.cache.set(key, outcome);
    return { outcome, cached: false };
  }

  private buildCommand(gate: GateDefinition): string {
    const base = this.options.commandOverrides?.[gate.id] ?? gate.command ?? '';
    const command = narrowCommand(base, gate);
    const wantsJson =
      gate.id === GateId.Conventions &&
      CONVENTION_CHECKER.test(command) &&
      !command.includes(JSON_FLAG);
    return wantsJson ? `${command} ${JSON_FLAG}` : command;
  }

  private judgeCommand(
    gate: GateDefinition,
    outcome: CommandOutcome,
    taskFiles?: readonly string[]
  ): GateVerdict {
    if (!outcome.command.trim())
      return { outcome: GateOutcome.Fail, detail: 'no command configured' };
    const unfinished = judgeUnfinished(outcome);
    if (unfinished) return unfinished;
    const findings =
      gate.id === GateId.Conventions ? parseConventionFindings(outcome.stdout) : null;
    if (findings) return judgeConventions(findings, taskFiles);
    if (outcome.exitCode === 0)
      return {
        outcome: GateOutcome.Pass,
        detail: `ok in ${(outcome.durationMs / MS_PER_SECOND).toFixed(1)} s`,
      };
    return {
      outcome: GateOutcome.Fail,
      detail: `exit ${String(outcome.exitCode)}: ${extractFailure(outcome.output)}`,
    };
  }

  private judgeCoverage(gate: GateDefinition, result: AgentResult): GateVerdict {
    const coverage = this.files.readCoverage();
    if (!coverage) return { outcome: GateOutcome.Fail, detail: NO_COVERAGE };
    return checkCoverage(result.changedFiles, coverage, {
      threshold: gate.threshold ?? this.stack.qualityGates[COVERAGE_SETTING] ?? DEFAULT_COVERAGE,
      layerRoot: this.stack.root,
      include: this.stack.coverageInclude,
      exclude: this.stack.coverageExclude,
      isTest: readTestMatcher(this.stack),
    });
  }
}
