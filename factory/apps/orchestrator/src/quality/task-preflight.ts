// Candidate results are checked by the same WorkspaceQualityService as the final handoff.
import { mkdtempSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { AgentRole } from '../../../../packages/contracts/src/index.ts';
import {
  normalizePaths,
  normalizeResult,
  type AgentRunRequest,
  type AgentResult,
} from '../runtime/provider.ts';
import {
  WorkspaceQualityService,
  type WorkspaceQualityOptions,
} from './service/workspace-quality-service.ts';
import { GATE_KINDS, GateKind, readStackProfile } from './gate-config.ts';

export interface PreflightRequest {
  readonly factoryRoot: string;
  readonly root: string;
  readonly stack: string;
  readonly request: Pick<AgentRunRequest, 'task' | 'runId' | 'related' | 'upstream'>;
}

const EXECUTORS = new Set([AgentRole.FrontendAgent, AgentRole.BackendAgent, AgentRole.QaAgent]);
/**
 * Gates QA's preflight leaves to the Factory: the whole API or e2e suite (2–3 min) and the defect
 * check that reads its result. The Factory runs them once after the QA run; in the preflight they
 * ran again on every call (run-12: 94 preflights, 90 of the 465 minutes of QA, the suite twice).
 */
const SUITE_GATE_KINDS: ReadonlySet<GateKind> = new Set([GateKind.Suite, GateKind.Defects]);

/** The gate kinds a candidate is checked with before it is handed back: QA's without the suites. */
export const selectPreflightGateKinds = (role: AgentRole): readonly GateKind[] =>
  role === AgentRole.QaAgent ? GATE_KINDS.filter(kind => !SUITE_GATE_KINDS.has(kind)) : GATE_KINDS;
const quote = (text: string): string => `'${text.replaceAll("'", "'\\''")}'`;

/** The stack whose checks an executor's preflight runs; undefined when the run has none. */
export function findPreflightStack(request: AgentRunRequest): string | undefined {
  if (!EXECUTORS.has(request.role)) return undefined;
  const source = request.context.sources.find(candidate =>
    /stacks\/[^/]+\/stack\.yaml$/.test(candidate.ref)
  );
  return /stacks\/([^/]+)\/stack\.yaml$/.exec(source?.ref ?? '')?.[1];
}

export function prepareTaskPreflight(request: AgentRunRequest, factoryRoot: string, root: string) {
  const stack = findPreflightStack(request);
  if (!stack) return undefined;
  const folder = mkdtempSync(join(tmpdir(), 'factory-preflight-'));
  const file = join(folder, 'request.json');
  const script = join(factoryRoot, 'tools/check-task.ts');
  const data: PreflightRequest = {
    factoryRoot,
    root,
    stack,
    request: {
      task: request.task,
      runId: request.runId,
      related: request.related,
      upstream: request.upstream,
    },
  };
  writeFileSync(file, JSON.stringify(data), { mode: 0o600 });
  return {
    file,
    script,
    command: `node --experimental-transform-types ${quote(script)} --request ${quote(file)}`,
    dispose: () => rmSync(folder, { recursive: true, force: true }),
  };
}

function taskFiles(data: PreflightRequest, result: AgentResult, layer: string): string[] {
  let branch: string[] = [];
  try {
    branch = execFileSync('git', ['diff', '--name-only', 'main', '--', layer], {
      cwd: data.root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .trim()
      .split('\n')
      .filter(Boolean);
  } catch {
    /* An initial repository without main still checks the candidate files. */
  }
  return [...new Set([...branch, ...result.changedFiles.map(file => file.path)])];
}

export async function checkTaskCandidate(
  data: PreflightRequest,
  candidate: AgentResult,
  commandOverrides?: WorkspaceQualityOptions['commandOverrides']
) {
  const stack = readStackProfile(data.factoryRoot, data.stack);
  const service = new WorkspaceQualityService({
    factoryRoot: data.factoryRoot,
    role: data.request.task.role,
    stack: data.stack,
    layerRoot: join(data.root, stack.root),
    project: { contract: join(data.root, 'contracts/openapi.yaml') },
    ...(commandOverrides ? { commandOverrides } : {}),
  });
  const result = normalizePaths(normalizeResult(candidate), {
    root: data.root,
    exists: path => existsSync(join(data.root, path)),
    layers: readdirSync(data.root, { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name),
  });
  return service.evaluate(
    {
      ...data.request,
      attempt: data.request.task.attempt,
      result,
      root: data.root,
      taskFiles: taskFiles(data, result, stack.root),
      gateKinds: selectPreflightGateKinds(data.request.task.role),
    },
    () => {},
    new AbortController().signal
  );
}
