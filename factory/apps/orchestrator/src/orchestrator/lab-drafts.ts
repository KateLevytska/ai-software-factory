// Agent lab, apart from a run (owner's decision, 21.11): a person gives the product analyst a task
// of kind Task brief with a request in their own words; the analyst drafts one task, and the person
// runs that task as an experiment of its own — the analyst's prompt and the executor's are tried together.
import {
  AgentRole,
  TASK_BRIEF_KIND,
  type NewTaskRequest,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import type { AgentResult, BacklogItem } from '../runtime/provider.ts';

export const isBriefTask = (task: Pick<Task, 'role' | 'kind'>): boolean =>
  task.role === AgentRole.ProductAnalyst && task.kind === TASK_BRIEF_KIND;

/** The lists of a drafted item that a new task keeps only when they hold something. */
function copyDraftLists(item: BacklogItem): Partial<NewTaskRequest> {
  return {
    ...(item.additionalKinds?.length ? { additionalKinds: [...item.additionalKinds] } : {}),
    ...(item.domainRules.length ? { domainRules: [...item.domainRules] } : {}),
    ...(item.covers.length ? { covers: [...item.covers] } : {}),
    ...(item.operations?.length ? { operations: [...item.operations] } : {}),
  };
}

/** The task the analyst drafted in a result, as a person would write it in the lab; null without one. */
export function readDraft(result: Pick<AgentResult, 'backlog'> | undefined): NewTaskRequest | null {
  const item = result?.backlog?.[0];
  if (!item) return null;
  return {
    title: item.title,
    description: item.description,
    role: item.role,
    kind: item.kind,
    acceptanceCriteria: item.acceptanceCriteria.map(criterion => criterion.text),
    ...copyDraftLists(item),
    ...(item.ui ? { ui: structuredClone(item.ui) } : {}),
  };
}
