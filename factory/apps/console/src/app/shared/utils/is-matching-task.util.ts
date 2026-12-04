import type { Run, Task } from '@contracts';
import { AGENT_ROLE_PRESENTATION } from '@shared/models/agent-role.constants';

/**
 * The task matches every word of a search (run-3, case 38): in its id, title or description,
 * or in the name of an agent that owns it or has run on it (who did the work).
 */
export function isMatchingTask(task: Task, query: string, runs: readonly Run[]): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const executors = runs
    .filter(run => run.taskId === task.id)
    .map(run => run.role)
    .concat(task.role)
    .map(role => `${role} ${AGENT_ROLE_PRESENTATION[role].label}`);
  const text = [task.id, task.title, task.description ?? '', ...executors].join(' ').toLowerCase();
  return words.every(word => text.includes(word));
}
