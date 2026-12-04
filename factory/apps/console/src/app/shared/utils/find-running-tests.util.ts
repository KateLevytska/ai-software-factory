import { AgentRole, EventType, RunStatus, type FactoryEvent, type Run } from '@contracts';
import { AGENT_ROLE_PRESENTATION } from '@shared/models/agent-role.constants';
import type { RunningTests } from '@shared/models/board-card.model';
import { HEREDOC_MARK, QA_TEST_COMMAND, SHELL_TOOL } from '@shared/models/running-tests.constants';

/** The command of a shell call: its input as the event logs it, or the `command` of a JSON input. */
function readCommand(input: unknown): string {
  const text = String(input ?? '');
  if (!text.startsWith('{')) return text;
  try {
    return String((JSON.parse(text) as { command?: unknown }).command ?? '');
  } catch {
    return text;
  }
}

/** A shell call starts the product's tests; the body of a heredoc in it is not run. */
function isTestCall(input: unknown): boolean {
  const [runnable = ''] = readCommand(input).split(HEREDOC_MARK);
  return QA_TEST_COMMAND.test(runnable);
}

/**
 * A shell call of the run started tests and has no result yet. Results of shell calls come in the
 * order of the calls, so each result closes the oldest open call.
 */
function hasOpenTestCall(runId: string, events: readonly FactoryEvent[]): boolean {
  const open: boolean[] = [];
  for (const event of events.filter(
    item => item.runId === runId && item.data['tool'] === SHELL_TOOL
  )) {
    if (event.type === EventType.RunToolCall) open.push(isTestCall(event.data['input']));
    if (event.type === EventType.RunToolResult) open.shift();
  }
  return open.includes(true);
}

/**
 * Tests a QA agent of the task runs now, and who runs them; null when none run. Only the live
 * events the console keeps are read, so a test call older than them is not seen.
 */
export function findRunningTests(
  taskId: string,
  runs: readonly Run[],
  events: readonly FactoryEvent[]
): RunningTests | null {
  const testing = runs.find(
    run =>
      run.taskId === taskId &&
      run.role === AgentRole.QaAgent &&
      run.status === RunStatus.Running &&
      hasOpenTestCall(run.id, events)
  );
  return testing ? { role: testing.role, by: AGENT_ROLE_PRESENTATION[testing.role].label } : null;
}
