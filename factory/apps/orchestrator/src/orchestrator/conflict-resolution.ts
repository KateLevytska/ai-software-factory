// Resolving a merge conflict instead of throwing work away (run-4, case 20): main is merged into the
// task's branch, the executor that owns each conflicted folder edits the markers away, and the
// Factory commits the merge. Nothing here counts as an attempt of the task.
import type { AgentRole } from '../../../../packages/contracts/src/index.ts';
import type { GitWorktrees, TaskWorkspace } from '../runtime/worktrees.ts';

/** The git steps a resolution needs. */
export type ConflictWorktrees = Pick<
  GitWorktrees,
  'mergeMain' | 'findConflictMarkers' | 'abortMerge' | 'commit'
>;

export interface ConflictResolutionDeps {
  readonly worktrees: ConflictWorktrees;
  /** Top-level folder → the executor that owns it (frontend → frontend-agent). */
  readonly layerOwners: Readonly<Record<string, AgentRole>>;
  /** Runs the owner of these files on the open merge; done when its run ended. */
  readonly resolve: (role: AgentRole, files: readonly string[]) => Promise<void>;
  /**
   * The owners' own checks on the merged branch (build, lint, format, unit tests): why they fail,
   * or null. The Factory runs them, not the resolving agent, so what goes into main is checked the
   * same way every time (run-6: a merge run rewrote tests that no check or reviewer saw).
   */
  readonly check?: (roles: readonly AgentRole[]) => Promise<string | null>;
  /**
   * The owner fixes only what the check found, on the merged branch, in a sub-run of the merge
   * (run-8: a duplicate of a helper main had meanwhile sent QA through a whole new cycle, 15
   * times). Done when its run ended; the Factory commits and checks once more.
   */
  readonly repair?: (role: AgentRole, failure: string) => Promise<void>;
}

export type ResolutionOutcome =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: string; readonly files?: readonly string[] };

const topFolderOf = (file: string): string => file.split('/')[0] ?? '';

/** Conflicted files by the executor that owns them; files no executor owns are listed apart. */
export function groupByOwner(
  files: readonly string[],
  owners: Readonly<Record<string, AgentRole>>
): {
  readonly byRole: ReadonlyMap<AgentRole, readonly string[]>;
  readonly unowned: readonly string[];
} {
  const byRole = new Map<AgentRole, string[]>();
  const unowned: string[] = [];
  for (const file of files) {
    const role = owners[topFolderOf(file)];
    if (role) byRole.set(role, [...(byRole.get(role) ?? []), file]);
    else unowned.push(file);
  }
  return { byRole, unowned };
}

/**
 * Merges main into the task's branch and has the conflicts resolved: a clean merge needs nobody, a
 * conflict goes to the owners of its files, one run per owner. What is still conflicted afterwards,
 * or belongs to no executor, ends the merge unchanged and is reported for a person.
 */
export async function resolveConflicts(
  workspace: Pick<TaskWorkspace, 'root'>,
  message: string,
  deps: ConflictResolutionDeps
): Promise<ResolutionOutcome> {
  const { worktrees } = deps;
  const update = worktrees.mergeMain(workspace.root);
  if (update.error)
    return { ok: false, reason: `main could not be merged into the branch: ${update.error}` };
  const { byRole, unowned } = groupByOwner(update.conflicts, deps.layerOwners);
  if (unowned.length) {
    worktrees.abortMerge(workspace.root);
    return {
      ok: false,
      reason: `merge conflict in ${unowned.join(', ')}, which no executor owns: a person resolves it`,
    };
  }
  for (const [role, files] of byRole) await deps.resolve(role, files);
  const left = worktrees.findConflictMarkers(workspace.root, update.conflicts);
  if (left.length) {
    worktrees.abortMerge(workspace.root);
    return { ok: false, reason: `merge conflict not resolved: markers left in ${left.join(', ')}` };
  }
  worktrees.commit(workspace.root, message);
  const failed = await checkAndRepair({ root: workspace.root, message }, [...byRole.keys()], deps);
  // The resolution stays committed: the owner fixes what fails on top of it.
  if (failed)
    return {
      ok: false,
      reason: `the checks fail on the merged branch: ${failed}`,
      files: update.conflicts,
    };
  return { ok: true };
}

/** The checks on the merged branch; a failure is repaired once by its owners and checked again. */
async function checkAndRepair(
  merge: { readonly root: string; readonly message: string },
  roles: readonly AgentRole[],
  deps: ConflictResolutionDeps
): Promise<string | null> {
  const failed = (await deps.check?.(roles)) ?? null;
  if (!failed || !deps.repair) return failed;
  for (const role of roles) await deps.repair(role, failed);
  deps.worktrees.commit(merge.root, `${merge.message}: fix the checks`);
  return (await deps.check?.(roles)) ?? null;
}
