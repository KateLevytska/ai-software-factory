// Where the code of an Agent lab experiment starts (owner's decision, 21.11: the lab works apart
// from a run). The skeleton is the product's first commit plus what was approved — specification,
// contract, generated API types, brand — so an agent builds one page with nothing else around it;
// an accepted experiment's branch lets pages build on each other; main is the run's code.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  LabBase,
  type LabBaseChoice,
  type LabExperiment,
} from '../../../../packages/contracts/src/index.ts';
import { BRAND_DIR, BrandAssets, SAMPLES_DIR, findSamplesSource } from '../project/assets.ts';
import { buildBranchName, type GitWorktrees, type TaskWorkspace } from '../runtime/worktrees.ts';

/** What main approved and a skeleton experiment needs: artifacts, generated API types, brand files. */
const APPROVED_PATHS = [
  'docs',
  'contracts',
  'frontend/src/app/shared/api/generated',
  BRAND_DIR,
] as const;
/** The samples folder explains itself to the Factory's users; the product does not serve it. */
const SAMPLES_README = 'README.md';
const SKELETON_MESSAGE =
  'Lab base: the skeleton with the approved artifacts, brand files and sample content';

export const DEFAULT_BASE: LabBaseChoice = { kind: LabBase.Main };

export class LabWorkspaces {
  private readonly worktrees: GitWorktrees;
  private readonly assets: BrandAssets;
  private readonly samples: string;

  constructor(options: {
    readonly worktrees: GitWorktrees;
    readonly factoryRoot: string;
    readonly projectId: string;
  }) {
    this.worktrees = options.worktrees;
    this.assets = new BrandAssets({
      factoryRoot: options.factoryRoot,
      project: options.projectId,
      workspaceRoot: null,
    });
    this.samples = findSamplesSource(options.factoryRoot, options.projectId);
  }

  /**
   * The experiment's worktree. On main it follows main and may start a review from a backlog
   * task's branch (`reviewFrom`); on the skeleton or an experiment it never takes main's work.
   */
  prepare(
    experiment: LabExperiment,
    start: { readonly reviewFrom?: string; readonly baseBranch: (id: string) => string | null }
  ): TaskWorkspace {
    const base = experiment.base ?? DEFAULT_BASE;
    if (base.kind === LabBase.Main)
      return this.worktrees.prepare(experiment.task, start.reviewFrom);
    const isNew = !this.worktrees.hasBranch(buildBranchName(experiment.task));
    const from = this.findStart(base, start.baseBranch);
    const workspace = this.worktrees.prepare(experiment.task, { from, followMain: false });
    if (!isNew) return workspace;
    if (base.kind === LabBase.Skeleton) this.addApproved(workspace.root);
    return { ...workspace, base: this.worktrees.markBranchBase(workspace.root) };
  }

  private findStart(base: LabBaseChoice, baseBranch: (id: string) => string | null): string {
    if (base.kind === LabBase.Skeleton) return this.worktrees.findRootCommit();
    const branch = base.experimentId ? baseBranch(base.experimentId) : null;
    if (!branch || !this.worktrees.hasBranch(branch))
      throw new Error(`experiment ${base.experimentId ?? '?'} has no branch to start from`);
    return branch;
  }

  /** The approved artifacts of main, the owner's brand files and sample content, committed on the new branch. */
  private addApproved(root: string): void {
    const brand = join(root, BRAND_DIR);
    for (const asset of this.assets.list()) {
      const file = this.assets.findFile(asset.name);
      if (!file) continue;
      if (!existsSync(brand)) mkdirSync(brand, { recursive: true });
      writeFileSync(join(brand, asset.name), file.data);
    }
    if (existsSync(this.samples))
      cpSync(this.samples, join(root, SAMPLES_DIR), {
        recursive: true,
        filter: source => !source.endsWith(SAMPLES_README),
      });
    this.worktrees.takeFromMain(root, APPROVED_PATHS, SKELETON_MESSAGE);
  }
}
