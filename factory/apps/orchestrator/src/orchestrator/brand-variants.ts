// The brand card's prompts (run-8 BUG-38): the person asks for three variants of one item — an
// icon, the logo, the favicon, a colour — and the designer draws only those while the brand waits at
// its gate. The drawing is a run of the brand task itself, on its branch (run-9: separate tasks
// D-02…D-07 filled the board and drew from the old logo). She takes one variant; it replaces the item
// in the brand she is approving, and the item needs her tick again.
import {
  AgentRole,
  ApprovalGate,
  BRAND_VARIANT_ITEM,
  BRAND_VARIANTS_CHANGE,
  BrandVariantsState,
  EventType,
  RunPurpose,
  TaskState,
  type BrandVariantsRun,
  type ApprovalBrandVariants,
  type BrandVariant,
  type BrandVariantChoice,
  type BrandVariantsRequest,
  type ProductDecision,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import type { AgentResult, Brand } from '../runtime/provider.ts';
import { OrchestratorPart } from './orchestrator-part.ts';
import { applyBrandChoice, isBrandChoice, type ChosenBrand } from './brand-decisions.ts';
import { checkBrandVariants } from '../quality/consistency/brand-variant-gates.ts';
import { GateOutcome } from '../quality/gates/verdict.ts';

/** The designer's kind of task that redraws one item (agent.md → Kinds of task). */
export const BRAND_VARIANTS_KIND = 'Brand variants';
const VARIANTS_PER_ITEM = 3;
const COLOUR_PREFIX = 'colour:';
const ICON_PREFIX = 'icon:';
const PROMPT_MAX_LENGTH = 1000;

/** The item as the brand has it now: what the designer redraws. */
function describeCurrentItem(brand: Brand, item: string): string {
  if (item === 'logo' || item === 'favicon') return brand[item];
  if (item.startsWith(COLOUR_PREFIX)) return brand.palette[item.slice(COLOUR_PREFIX.length)] ?? '';
  const icon = brand.icons?.find(other => `${ICON_PREFIX}${other.use}` === item);
  return icon?.primeIcon ? `PrimeIcon ${icon.primeIcon}` : (icon?.file ?? '');
}

/**
 * The task's words: the owner's prompt, the item as it is, and the brand it belongs to — the brand
 * waits at its gate on its own branch, so the variants task reads it here, not in main.
 */
const describeVariantsTask = (item: string, prompt: string, brand: Brand): string =>
  [
    `Draw ${VARIANTS_PER_ITEM} variants of the brand's ${item}, as the product owner asks:`,
    `"${prompt}"`,
    `Now: ${describeCurrentItem(brand, item)}.`,
    // The logo she has chosen is the reference of every item (run-9: a favicon task drew from the old one).
    `The logo now: ${brand.logo}; the favicon now: ${brand.favicon}.`,
    `The brand: ${brand.name}; palette ${JSON.stringify(brand.palette)}; fonts ${brand.fonts.heading} / ${brand.fonts.body}.`,
    ...(item === 'logo'
      ? [
          'Each logo variant brings its favicon, drawn from the same mark, its colours as the palette roles they fill and the name its wordmark reads (skill brand-design → Brand variants).',
        ]
      : []),
    'Keep the rest of the brand as it is; report brandVariants (skill brand-design → Brand variants).',
  ].join('\n');

/**
 * The logo she takes, with the favicon, the colours and the name drawn with it (run-9: either can
 * still be asked for apart; run-12: the name stayed the old one while the wordmark read another).
 */
const applyLogo = <T extends Brand>(brand: T, variant: BrandVariant): T => ({
  ...brand,
  name: variant.name?.trim() || brand.name,
  logo: variant.file ?? brand.logo,
  favicon: variant.favicon ?? brand.favicon,
  palette: { ...brand.palette, ...variant.palette },
});

/** One colour role of the palette. */
const applyColour = <T extends Brand>(brand: T, role: string, colour: string): T => ({
  ...brand,
  palette: { ...brand.palette, [role]: colour },
});

/** One icon of the set: a PrimeIcon or her own file. */
function applyIcon<T extends Brand>(brand: T, use: string, variant: BrandVariant): T {
  const icon = variant.primeIcon
    ? { use, primeIcon: variant.primeIcon }
    : { use, file: variant.file ?? '' };
  return { ...brand, icons: (brand.icons ?? []).map(other => (other.use === use ? icon : other)) };
}

/** The brand with one variant in place of its item. */
export function applyBrandVariant<T extends Brand>(
  brand: T,
  item: string,
  variant: BrandVariant
): T {
  if (item === 'logo') return applyLogo(brand, variant);
  if (item === 'favicon') return { ...brand, favicon: variant.file ?? brand.favicon };
  if (item.startsWith(COLOUR_PREFIX) && variant.colour)
    return applyColour(brand, item.slice(COLOUR_PREFIX.length), variant.colour);
  return item.startsWith(ICON_PREFIX)
    ? applyIcon(brand, item.slice(ICON_PREFIX.length), variant)
    : brand;
}

/** A chosen variant in words: its file, colour or PrimeIcon, and what it brings with it. */
function describeChosenVariant(variant: BrandVariant): string {
  const what = variant.file ?? variant.colour ?? `the PrimeIcon ${variant.primeIcon ?? ''}`;
  const favicon = variant.favicon ? `, favicon ${variant.favicon}` : '';
  const palette = variant.palette ? `, palette ${JSON.stringify(variant.palette)}` : '';
  const name = variant.name ? `, name "${variant.name}"` : '';
  return `variant ${variant.id}: ${what}${favicon}${palette}${name}`;
}

/** The id of the owner's decision for a chosen variant, one per item: BRAND-variant-logo. */
export const CHOSEN_VARIANT_PREFIX = 'BRAND-variant-';
/** `variant v3: …`: the id that starts a chosen variant's words (describeChosenVariant). */
const CHOSEN_VARIANT_ID = /^variant ([^:]+):/;

/** A decision of the brand task that chose a variant, with the run that drew it. */
const isVariantChoice = (
  decision: ProductDecision,
  brandTaskId: string
): decision is ProductDecision & { readonly runId: string } =>
  decision.taskId === brandTaskId &&
  decision.questionId.startsWith(CHOSEN_VARIANT_PREFIX) &&
  decision.runId !== null;

/** A decision of the brand task that chose its name, colours, scheme, look, fonts or own files. */
const isOwnerChoice = (decision: ProductDecision, brandTaskId: string): boolean =>
  decision.taskId === brandTaskId && isBrandChoice(decision);

/**
 * The brand with the owner's decisions on the card, taken from her binding decisions rather than
 * from the designer's last result, which a rework may have turned back (run-10: the rework for the
 * scheme returned the old logo; final audit: it returned the old primary): every variant she took,
 * every name, colour, scheme, look, font and own file she chose, in time order, the later winning
 * (run-12: a rename after taking a logo variant went back to the variant's name).
 */
export interface ChosenVariantsSource {
  readonly brandTaskId: string;
  /** The owner's decisions; those of the brand task on its brand count. */
  readonly decisions: readonly ProductDecision[];
  /** The variants a run drew, by its id. */
  readonly readVariants: (runId: string) => readonly BrandVariant[];
}

export function applyChosenVariants(
  brand: Brand,
  { brandTaskId, decisions, readVariants }: ChosenVariantsSource
): ChosenBrand {
  return decisions
    .filter(
      decision => isVariantChoice(decision, brandTaskId) || isOwnerChoice(decision, brandTaskId)
    )
    .sort((first, second) => first.ts.localeCompare(second.ts))
    .reduce<ChosenBrand>(
      (current, decision) => applyOwnerDecision(current, decision, readVariants),
      brand
    );
}

/** Where a brand task's results and the owner's decisions are read (the store). */
export interface BrandRecords {
  findLatestResult(taskId: string): AgentResult | undefined;
  findResult(runId: string): AgentResult | undefined;
  listDecisions(): readonly ProductDecision[];
}

/**
 * A brand task's last brand with every decision the owner made on its card in place: what the card
 * shows and what her approval writes into product.variables.yaml.
 */
export function readBrandAsChosen(records: BrandRecords, taskId: string): ChosenBrand | undefined {
  const brand = records.findLatestResult(taskId)?.brand;
  if (!brand) return undefined;
  return applyChosenVariants(brand, {
    brandTaskId: taskId,
    decisions: records.listDecisions(),
    readVariants: runId => records.findResult(runId)?.brandVariants?.variants ?? [],
  });
}

/** One decision of the owner on the brand: one of her choices, or the variant she took of an item. */
function applyOwnerDecision(
  brand: ChosenBrand,
  decision: ProductDecision,
  readVariants: ChosenVariantsSource['readVariants']
): ChosenBrand {
  if (!decision.questionId.startsWith(CHOSEN_VARIANT_PREFIX))
    return applyBrandChoice(brand, decision);
  const variantId = CHOSEN_VARIANT_ID.exec(decision.answer)?.[1];
  const variant = readVariants(decision.runId ?? '').find(other => other.id === variantId);
  const item = decision.questionId.slice(CHOSEN_VARIANT_PREFIX.length);
  return variant ? applyBrandVariant(brand, item, variant) : brand;
}

/** The item and the prompt of a request, or why they cannot be drawn. */
function readVariantsRequest(request: BrandVariantsRequest): { item: string; prompt: string } {
  const item = request.item?.trim() ?? '';
  const prompt = request.prompt?.trim() ?? '';
  if (!BRAND_VARIANT_ITEM.test(item))
    throw new Error(`no variants of "${item}": the logo, the favicon, a colour or an icon`);
  if (!prompt || prompt.length > PROMPT_MAX_LENGTH)
    throw new Error(`the prompt says what to change, in at most ${PROMPT_MAX_LENGTH} characters`);
  return { item, prompt };
}

/** A run when its drawing ends: drawn, or failed with the reason the card shows. */
const settleRun = (run: BrandVariantsRun, failure: string | null): BrandVariantsRun =>
  failure
    ? { ...run, state: BrandVariantsState.Failed, reason: failure.slice(0, REASON_LENGTH) }
    : { ...run, state: BrandVariantsState.Drawn };

/** The marker of a brand task's variants runs: R-D-01-variants, R-D-01-variants-2 … */
const VARIANTS_MARKER = 'variants';
/** A reason as the card shows it. */
const REASON_LENGTH = 300;
/** How a variants run shows on the card, in the states it already knows. */
const STATE_ON_CARD: Readonly<Record<BrandVariantsState, TaskState>> = {
  [BrandVariantsState.Drawing]: TaskState.InProgress,
  [BrandVariantsState.Drawn]: TaskState.Done,
  [BrandVariantsState.Failed]: TaskState.Blocked,
};

/** The item a choice is for and the variants it chooses from. */
interface VariantsSource {
  readonly item: string;
  readonly variants: readonly BrandVariant[];
}

export class BrandVariants extends OrchestratorPart {
  /** Drawings in progress by brand task: one at a time, so two never write the same branch. */
  private readonly queues = new Map<string, Promise<void>>();
  /** Runs this process is drawing; a run left "drawing" by a restart is not one of them. */
  private readonly drawing = new Set<string>();

  /** The designer draws three variants of the item as a run of the brand task; the brand keeps waiting. */
  request(brandTaskId: string, request: BrandVariantsRequest): Task {
    const brandTask = this.requireWaitingBrand(brandTaskId);
    const brand = this.store.findLatestResult(brandTaskId)?.brand;
    if (!brand) throw new Error(`${brandTaskId} has no brand to draw variants of`);
    const { item, prompt } = readVariantsRequest(request);
    const runId = this.kernel.allocateRunId(`R-${brandTaskId}-${VARIANTS_MARKER}`);
    const run: BrandVariantsRun = { runId, item, prompt, state: BrandVariantsState.Drawing };
    this.saveRuns(brandTaskId, runs => [...runs, run]);
    this.drawing.add(runId);
    this.kernel.publish(EventType.HumanDecision, brandTask, {
      kind: 'brand-variants',
      item,
      prompt,
      runId,
      planned: true,
      fromState: brandTask.state,
    });
    const previous = this.queues.get(brandTaskId) ?? Promise.resolve();
    const next = previous.then(() => this.draw(brandTaskId, run));
    this.queues.set(brandTaskId, next);
    return this.kernel.requireTask(brandTaskId);
  }

  /** The variants asked on a brand's card, oldest first, with what each run drew so far. */
  list(brandTaskId: string): ApprovalBrandVariants[] {
    const task = this.store.findTask(brandTaskId);
    const runs = (task?.brandVariantRuns ?? []).map(run => this.describeRun(run));
    // Variants drawn as tasks of their own before run-9 still show on their brand's card.
    const tasks = this.store
      .listTasks(this.deps.projectId)
      .filter(other => other.brandItem?.taskId === brandTaskId)
      .map(other => ({
        item: other.brandItem!.item,
        taskId: other.id,
        prompt: other.brandItem!.prompt,
        state: other.state,
        variants:
          other.state === TaskState.Done
            ? [...(this.store.findLatestResult(other.id)?.brandVariants?.variants ?? [])]
            : [],
      }));
    return [...tasks, ...runs];
  }

  /** Resolves once every drawing asked so far for the brand has ended (drawn or failed). */
  settle(brandTaskId: string): Promise<void> {
    return this.queues.get(brandTaskId) ?? Promise.resolve();
  }

  /** Whether the designer is still drawing variants for the brand: its approval waits for them. */
  isDrawing(brandTaskId: string): boolean {
    return (this.store.findTask(brandTaskId)?.brandVariantRuns ?? []).some(run =>
      this.drawing.has(run.runId)
    );
  }

  /** The person takes a variant: it replaces the item in the brand she is approving. */
  choose(brandTaskId: string, choice: BrandVariantChoice): Task {
    const brandTask = this.requireWaitingBrand(brandTaskId);
    const source = this.findSource(brandTask, choice.variantsTaskId);
    const variant = source?.variants.find(other => other.id === choice.variantId);
    const result = this.store.findLatestResult(brandTaskId);
    if (!source || !variant || !result?.brand)
      throw new Error(
        `${choice.variantsTaskId} has no variant ${choice.variantId} for ${brandTaskId}`
      );
    this.store.saveResult({
      ...result,
      brand: applyBrandVariant(result.brand, source.item, variant),
    });
    // Binding for every later run of the brand, a rework included (run-10: a rework lost it).
    this.store.saveDecision({
      taskId: brandTaskId,
      runId: choice.variantsTaskId,
      ts: new Date().toISOString(),
      questionId: `${CHOSEN_VARIANT_PREFIX}${source.item}`,
      question: `Brand ${source.item}`,
      answer: `${describeChosenVariant(variant)}, chosen by the product owner on the brand card; keep it`,
    });
    this.kernel.publish(EventType.HumanDecision, brandTask, {
      kind: 'brand-variant',
      item: source.item,
      variant: variant.id,
      from: choice.variantsTaskId,
      planned: true,
      fromState: brandTask.state,
    });
    return brandTask;
  }

  /** One drawing: the designer's run on the brand's branch, checked, committed and merged. */
  private async draw(brandTaskId: string, run: BrandVariantsRun): Promise<void> {
    try {
      const failure = await this.runDesigner(brandTaskId, run);
      this.finish(brandTaskId, run.runId, failure);
    } catch (error) {
      this.finish(brandTaskId, run.runId, error instanceof Error ? error.message : String(error));
    } finally {
      this.drawing.delete(run.runId);
      this.announceSettled(brandTaskId, run.runId);
    }
  }

  /**
   * The card refreshes on a task's update: once the run is settled and no longer drawing, say so
   * (run-12: the run was saved drawn without an event, and the console showed "drawing" until a reload).
   */
  private announceSettled(brandTaskId: string, runId: string): void {
    const task = this.store.findTask(brandTaskId);
    const run = task?.brandVariantRuns?.find(other => other.runId === runId);
    if (!task || !run) return;
    this.kernel.publish(EventType.TaskUpdated, task, {
      change: BRAND_VARIANTS_CHANGE,
      runId,
      state: run.state,
    });
  }

  /** Runs the designer; returns why no variants came, or null. */
  private async runDesigner(brandTaskId: string, run: BrandVariantsRun): Promise<string | null> {
    const brandTask = this.kernel.requireTask(brandTaskId);
    const brand = this.store.findLatestResult(brandTaskId)?.brand;
    const { worktrees } = this.deps;
    if (!brand || !worktrees) return 'the brand or its repository is not there';
    const workspace = worktrees.prepare(brandTask, { followMain: false });
    const subject: Task = {
      ...brandTask,
      kind: BRAND_VARIANTS_KIND,
      title: `Variants of ${run.item}`,
      description: describeVariantsTask(run.item, run.prompt, brand),
      acceptanceCriteria: [
        {
          id: 'AC-1',
          text: `${VARIANTS_PER_ITEM} variants of ${run.item} that do what the owner asked`,
        },
      ],
      gate: null,
    };
    const outcome = await this.parts.agentRuns.runAgent({
      task: subject,
      role: AgentRole.Designer,
      runId: run.runId,
      context: this.deps.contextBuilder.build(subject, [], {
        artifacts: this.store.listCurrentArtifacts(),
      }),
      controller: new AbortController(),
      extra: {
        feedback: null,
        related: [],
        upstream: this.parts.backlog.readUpstream(),
        decisions: this.store.listDecisions(),
        workspaceRoot: workspace.root,
      },
      workspace,
      purpose: RunPurpose.BrandVariants,
    });
    if (!outcome.result) return outcome.failure ?? 'the designer returned nothing';
    const verdict = checkBrandVariants(outcome.result, workspace.root);
    if (verdict.outcome !== GateOutcome.Pass) return verdict.detail;
    // The card reads the variants from this result (run-10: unsaved, the card stayed empty). A
    // variants run is never the brand task's own latest result (store: OWN_RUN).
    this.store.saveResult({ ...outcome.result, runId: run.runId, taskId: brandTaskId });
    this.parts.integration.commitRun(brandTask, {
      workspace,
      runId: run.runId,
      result: outcome.result,
    });
    const merged = await this.parts.integration.mergeTask(brandTask, run.runId);
    return merged.ok ? null : 'the variants could not be merged into main';
  }

  private finish(brandTaskId: string, runId: string, failure: string | null): void {
    this.saveRuns(brandTaskId, runs =>
      runs.map(run => (run.runId === runId ? settleRun(run, failure) : run))
    );
  }

  private saveRuns(
    brandTaskId: string,
    change: (runs: readonly BrandVariantsRun[]) => readonly BrandVariantsRun[]
  ): void {
    const task = this.kernel.requireTask(brandTaskId);
    this.store.saveTask({ ...task, brandVariantRuns: change(task.brandVariantRuns ?? []) });
  }

  /** A run as the card shows it; one left "drawing" by a restart reads as failed. */
  private describeRun(run: BrandVariantsRun): ApprovalBrandVariants {
    const stopped = run.state === BrandVariantsState.Drawing && !this.drawing.has(run.runId);
    const failure = stopped ? 'stopped by a restart: ask again' : run.reason;
    return {
      item: run.item,
      taskId: run.runId,
      prompt: run.prompt,
      state: STATE_ON_CARD[stopped ? BrandVariantsState.Failed : run.state],
      variants:
        run.state === BrandVariantsState.Drawn
          ? [...(this.store.findResult(run.runId)?.brandVariants?.variants ?? [])]
          : [],
      ...(failure ? { failure } : {}),
    };
  }

  /** Where the chosen variant comes from: a run of the brand task, or an older variants task. */
  private findSource(brandTask: Task, sourceId: string): VariantsSource | null {
    const run = brandTask.brandVariantRuns?.find(other => other.runId === sourceId);
    return run ? this.readRunSource(run) : this.readTaskSource(brandTask, sourceId);
  }

  private readRunSource(run: BrandVariantsRun): VariantsSource {
    return {
      item: run.item,
      variants: this.store.findResult(run.runId)?.brandVariants?.variants ?? [],
    };
  }

  /** Variants drawn as a task of their own, before run-9. */
  private readTaskSource(brandTask: Task, taskId: string): VariantsSource | null {
    const item = this.store.findTask(taskId)?.brandItem;
    if (item?.taskId !== brandTask.id) return null;
    return {
      item: item.item,
      variants: this.store.findLatestResult(taskId)?.brandVariants?.variants ?? [],
    };
  }

  private requireWaitingBrand(taskId: string): Task {
    const task = this.kernel.requireTask(taskId);
    if (task.gate !== ApprovalGate.Brand || task.state !== TaskState.Waiting)
      throw new Error(`${taskId} is not a brand waiting for its approval`);
    return task;
  }
}
