import type { Task } from '@contracts';
import { OWN_TASKS_GROUP } from '../models/lab.constants';
import type { LabExperimentCard, LabGroup } from '../models/lab.model';

/**
 * Experiments grouped by the backlog task they copy, so the agents tried on one task are compared
 * side by side; tasks written in the lab come last. Newest experiment first within a group.
 */
export function groupLabCards(
  cards: readonly LabExperimentCard[],
  tasks: readonly Task[]
): LabGroup[] {
  const titles = new Map(tasks.map(task => [task.id, `${task.id} · ${task.title}`]));
  const groups = new Map<string, LabExperimentCard[]>();
  for (const card of cards) {
    const key = card.sourceTaskId ?? OWN_TASKS_GROUP.key;
    groups.set(key, [card, ...(groups.get(key) ?? [])]);
  }
  return [...groups.entries()]
    .map(([key, grouped]) => ({
      key,
      title: key === OWN_TASKS_GROUP.key ? OWN_TASKS_GROUP.title : (titles.get(key) ?? key),
      cards: grouped,
    }))
    .sort(
      (left, right) =>
        Number(left.key === OWN_TASKS_GROUP.key) - Number(right.key === OWN_TASKS_GROUP.key)
    );
}
