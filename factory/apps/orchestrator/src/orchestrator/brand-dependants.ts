// One entry point for the look: the approved brand (gate brand). The theme, the design system and
// every screen design build on it, so none of them starts while the brand is not approved — whatever
// dependencies the backlog gave them (run-10: D-02 drew the components from a brand still changing).
import {
  AgentRole,
  ApprovalGate,
  TaskState,
  type Task,
} from '../../../../packages/contracts/src/index.ts';

const THEME_KIND = /theme/i;
/** The designer's kinds that draw in the brand's colours, fonts and logo. */
const DESIGNER_KINDS: ReadonlySet<string> = new Set(['Design system', 'Screen design']);

/** What builds on the brand: the frontend's theme, the design system and the screen designs. */
export const buildsOnBrand = (task: Pick<Task, 'role' | 'kind'>): boolean =>
  (task.role === AgentRole.FrontendAgent && THEME_KIND.test(task.kind)) ||
  (task.role === AgentRole.Designer && DESIGNER_KINDS.has(task.kind));

/** The project's brand task (the designer's task behind the brand gate), if it has one. */
export const findBrandTask = (tasks: readonly Task[]): Task | undefined =>
  tasks.find(task => task.role === AgentRole.Designer && task.gate === ApprovalGate.Brand);

/** Whether a task must wait because the brand it builds on is not approved yet. */
export function waitsForBrand(task: Task, tasks: readonly Task[]): boolean {
  const brand = findBrandTask(tasks);
  return (
    Boolean(brand) &&
    brand!.id !== task.id &&
    buildsOnBrand(task) &&
    brand!.state !== TaskState.Done
  );
}
