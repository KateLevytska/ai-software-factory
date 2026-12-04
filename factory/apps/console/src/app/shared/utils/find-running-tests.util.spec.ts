import { describe, it, expect } from 'vitest';
import { AgentRole, EventType, RunStatus } from '@contracts';
import { buildEvent, buildRun } from '../../testing/factory-builders';
import { findRunningTests } from './find-running-tests.util';

const QA_RUN = 'R-F-08-1-qa';
const qaRun = (status: RunStatus) =>
  buildRun({ id: QA_RUN, taskId: 'F-08', role: AgentRole.QaAgent, status });
const call = (seq: number, input: string, runId = QA_RUN) =>
  buildEvent(seq, EventType.RunToolCall, { runId, data: { tool: 'Bash', input } });
const result = (seq: number, runId = QA_RUN) =>
  buildEvent(seq, EventType.RunToolResult, { runId, data: { tool: 'Bash', outcome: 'ok' } });
const E2E = 'cd qa && npx playwright test --project=e2e e2e/f-08-search.spec.ts --reporter=line';

describe('findRunningTests', () => {
  it('names the QA agent while its Playwright call has no result', () => {
    expect(findRunningTests('F-08', [qaRun(RunStatus.Running)], [call(1, E2E)])).toEqual({
      role: AgentRole.QaAgent,
      by: 'QA Agent',
    });
  });

  it('shows nothing once the call has its result', () => {
    expect(
      findRunningTests('F-08', [qaRun(RunStatus.Running)], [call(1, E2E), result(2)])
    ).toBeNull();
  });

  it('closes the oldest open call with each result', () => {
    const events = [call(1, 'ls qa'), call(2, 'npm run test:api'), result(3)];
    expect(findRunningTests('F-08', [qaRun(RunStatus.Running)], events)).not.toBeNull();
  });

  it('does not take a heredoc that writes a spec for a test run', () => {
    const writing = "cat > e2e/x.spec.ts <<'EOF'\n// npx playwright test e2e/x.spec.ts\nEOF";
    expect(findRunningTests('F-08', [qaRun(RunStatus.Running)], [call(1, writing)])).toBeNull();
  });

  it('reads the command of a JSON input', () => {
    const json = JSON.stringify({ command: 'npx playwright test --project=api' });
    expect(findRunningTests('F-08', [qaRun(RunStatus.Running)], [call(1, json)])).not.toBeNull();
  });

  it('ignores runs that are over, of other tasks or of other agents', () => {
    const frontend = buildRun({
      id: 'R-F-08-2',
      taskId: 'F-08',
      role: AgentRole.FrontendAgent,
      status: RunStatus.Running,
    });
    expect(findRunningTests('F-08', [qaRun(RunStatus.Stopped)], [call(1, E2E)])).toBeNull();
    expect(findRunningTests('F-09', [qaRun(RunStatus.Running)], [call(1, E2E)])).toBeNull();
    expect(findRunningTests('F-08', [frontend], [call(1, E2E, 'R-F-08-2')])).toBeNull();
  });
});
