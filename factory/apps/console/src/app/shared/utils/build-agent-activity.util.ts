import {
  AGENT_ROLES,
  type FactoryEvent,
  type Run,
  type Task,
  TaskState,
  RunStatus,
  EventType,
} from '@contracts';
import type { AgentActivityViewModel } from '@shared/models/agent-activity.model';
import { findEventAgent } from './find-event-agent.util';
import { USD_ROUNDING } from '@shared/models/units.constants';

const QUIET: ReadonlySet<FactoryEvent['type']> = new Set([
  EventType.RunUsage,
  EventType.RunSkillLoaded,
]);
const FINISHED: ReadonlySet<TaskState> = new Set<TaskState>([TaskState.Done]);

/**
 * What each agent role is doing now and has done so far (thesis 2.6.1, 3.6): the
 * tasks it is running, its latest visible action in the event log, its runs, the
 * tasks it owns and what its runs cost. One entry per role, in the order of the roles.
 */
export function buildAgentActivity(
  tasks: readonly Task[],
  runs: readonly Run[],
  events: readonly FactoryEvent[]
): AgentActivityViewModel[] {
  const roleOfRun = new Map(runs.map(run => [run.id, run.role]));
  return AGENT_ROLES.map(role => {
    const own = runs.filter(run => run.role === role);
    const owned = tasks.filter(task => task.role === role);
    const lastEvent =
      [...events]
        .reverse()
        .find(event => !QUIET.has(event.type) && findEventAgent(event, roleOfRun) === role) ?? null;
    return {
      role,
      working: own.filter(run => run.status === RunStatus.Running).map(run => run.taskId),
      lastEvent,
      runs: own.length,
      openTasks: owned.filter(task => !FINISHED.has(task.state)).length,
      doneTasks: owned.filter(task => FINISHED.has(task.state)).length,
      costUsd:
        Math.round(own.reduce((sum, run) => sum + run.costUsd, 0) * USD_ROUNDING) / USD_ROUNDING,
    };
  });
}
