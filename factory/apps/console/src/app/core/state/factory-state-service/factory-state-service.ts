import { Service, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { BRAND_FILES, currentState, EventType, TaskState } from '@contracts';
import type {
  BrandVariantChoice,
  BrandVariantsRequest,
  AgentRole,
  ApprovalView,
  BrandChanges,
  FactoryEvent,
  AdoptDraftRequest,
  AgentPromptTexts,
  FactoryMode,
  HumanDecisionRequest,
  IncorrectFindingRequest,
  LabStepRequest,
  NewLabExperimentRequest,
  NewLabRunRequest,
  NewTaskRequest,
  ProjectSnapshot,
  Run,
  TaskPriority,
  TokenUsage,
} from '@contracts';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { FactoryStreamService } from '@core/realtime/factory-stream-service/factory-stream-service';
import type { BrandUploads } from '@shared/models/approval.model';
import { REFRESH_DEBOUNCE_MS } from '@shared/config/console.config';

/** Events after which the snapshot is re-read from the API (the log, not the stream, is the truth). */
const REFRESH_ON = new Set<FactoryEvent['type']>([
  EventType.FactoryStarted,
  EventType.FactoryPaused,
  EventType.FactoryIdle,
  EventType.TaskStateChanged,
  EventType.TaskCreated,
  EventType.TaskUpdated,
  EventType.RunStarted,
  EventType.RunFinished,
  EventType.HumanDecision,
  EventType.RepoChanged,
  EventType.ArtifactVersioned,
  EventType.LabStepFinished,
]);
const UNREACHABLE =
  'The orchestrator is not reachable. Start it with npm start in apps/orchestrator.';
const WAITING: TaskState = TaskState.Waiting;
/** Where the product serves its brand files from; an upload replaces the designer's file there. */
const BRAND_DIR = 'frontend/public/brand';
/** Where the product serves the photos of the home page's cards from. */
const CARDS_DIR = 'frontend/public/samples/cards';
const CARD_PREFIX = 'card-';
const readExtension = (file: File): string =>
  /\.[a-z0-9]+$/i.exec(file.name)?.[0]?.toLowerCase() ?? '.svg';

/** Console state: one snapshot of the project kept current by the event stream (FE-STATE-01). */
@Service()
export class FactoryStateService {
  private readonly api = inject(FactoryApiService);
  private readonly stream = inject(FactoryStreamService);
  private readonly snapshotState = signal<ProjectSnapshot | null>(null);
  private readonly approvalsState = signal<readonly ApprovalView[]>([]);
  private readonly errorState = signal<string | null>(null);
  private readonly versionState = signal(0);
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private started = false;

  readonly snapshot = this.snapshotState.asReadonly();
  readonly error = this.errorState.asReadonly();
  /** Increments on every state-relevant event; detail views re-fetch on it. */
  readonly version = this.versionState.asReadonly();
  readonly tasks = computed(() => this.snapshotState()?.tasks ?? []);
  readonly runs = computed(() => this.snapshotState()?.runs ?? []);
  /** Approval cards of the tasks that wait for a person, read with every snapshot. */
  readonly approvals = this.approvalsState.asReadonly();
  readonly events = this.stream.events;
  readonly connection = this.stream.status;

  /** Loads the snapshot and subscribes to live events; safe to call more than once. */
  async init(): Promise<void> {
    if (this.started) return;
    this.started = true;
    this.stream.onEvent(event => this.apply(event));
    await this.refresh();
    this.stream.connect(0);
  }

  async start(): Promise<void> {
    await this.runCommand(firstValueFrom(this.api.start()));
  }

  async pause(): Promise<void> {
    await this.runCommand(firstValueFrom(this.api.pause()));
  }

  /** Re-seeds the demo backlog; the new log starts from sequence 1. */
  async reset(): Promise<void> {
    await this.runCommand(firstValueFrom(this.api.reset()));
    this.stream.connect(0);
  }

  /** A decision; on the brand card the chosen logo and favicon are uploaded first and named in it. */
  async decide(
    taskId: string,
    decision: HumanDecisionRequest,
    uploads: BrandUploads = {}
  ): Promise<void> {
    await this.runCommand(
      (async () => {
        const brand: { -readonly [K in keyof BrandChanges]: BrandChanges[K] } = {
          ...decision.brand,
        };
        for (const kind of BRAND_FILES) {
          const file = uploads[kind];
          if (!file) continue;
          const saved = await firstValueFrom(
            this.api.uploadAsset(file, `${kind}${readExtension(file)}`)
          );
          brand[kind] = `${BRAND_DIR}/${saved.name}`;
        }
        if (uploads.cardPhotos?.length)
          brand.cardPhotos = await this.uploadCardPhotos(uploads.cardPhotos);
        const withBrand = Object.keys(brand).length ? { ...decision, brand } : decision;
        return firstValueFrom(this.api.decide(taskId, withBrand));
      })()
    );
  }

  /** The brand card: the person asks the designer for three variants of one item. */
  async requestBrandVariants(taskId: string, request: BrandVariantsRequest): Promise<void> {
    await this.runCommand(firstValueFrom(this.api.requestBrandVariants(taskId, request)));
  }

  /** The brand card: the person takes one variant in place of its item. */
  async chooseBrandVariant(taskId: string, choice: BrandVariantChoice): Promise<void> {
    await this.runCommand(firstValueFrom(this.api.chooseBrandVariant(taskId, choice)));
  }

  /** The owner's card photos, saved as card-1, card-2… in their order; their repository paths. */
  private async uploadCardPhotos(files: readonly File[]): Promise<string[]> {
    const paths: string[] = [];
    for (const [index, file] of files.entries()) {
      const name = `${CARD_PREFIX}${index + 1}${readExtension(file)}`;
      const saved = await firstValueFrom(this.api.uploadCardPhoto(file, name));
      paths.push(`${CARDS_DIR}/${saved.name}`);
    }
    return paths;
  }

  /** Adds a task for one agent; false when the orchestrator refused it (the reason is in `error`). */
  async createTask(request: NewTaskRequest): Promise<boolean> {
    return this.runCommand(firstValueFrom(this.api.createTask(request)));
  }

  async setMode(mode: FactoryMode): Promise<void> {
    await this.runCommand(firstValueFrom(this.api.setMode(mode)));
  }

  /** A new experiment of the Agent lab; false when the orchestrator refused it. */
  async stopLabRun(id: string): Promise<boolean> {
    return this.runCommand(firstValueFrom(this.api.stopLabRun(id)));
  }

  async createLabRun(request: NewLabRunRequest): Promise<boolean> {
    return this.runCommand(firstValueFrom(this.api.createLabRun(request)));
  }

  async createExperiment(request: NewLabExperimentRequest): Promise<boolean> {
    return this.runCommand(firstValueFrom(this.api.createExperiment(request)));
  }

  /** The analyst's drafted task runs as an experiment of its own; false when refused. */
  async adoptLabDraft(experimentId: string, request: AdoptDraftRequest): Promise<boolean> {
    return this.runCommand(firstValueFrom(this.api.adoptLabDraft(experimentId, request)));
  }

  async startLabStep(experimentId: string, request: LabStepRequest): Promise<boolean> {
    return this.runCommand(firstValueFrom(this.api.startLabStep(experimentId, request)));
  }

  /** A review finding the owner judges incorrect; false when the orchestrator refused it. */
  async markIncorrect(
    runId: string,
    judged: { readonly index: number; readonly request: IncorrectFindingRequest }
  ): Promise<boolean> {
    return this.runCommand(
      firstValueFrom(this.api.markIncorrect(runId, judged.index, judged.request))
    );
  }

  /** The Product preview serves an experiment (null: main again). */
  async serveExperiment(experimentId: string | null): Promise<boolean> {
    const request = experimentId ? this.api.serveExperiment(experimentId) : this.api.serveMain();
    return this.runCommand(firstValueFrom(request));
  }

  /** The prompt the next agent would get; null when the orchestrator could not build it. */
  async previewLabPrompt(
    experimentId: string,
    request: LabStepRequest
  ): Promise<AgentPromptTexts | null> {
    try {
      const prompt = await firstValueFrom(this.api.previewLabPrompt(experimentId, request));
      this.errorState.set(null);
      return prompt;
    } catch (error) {
      this.errorState.set(this.describeRefusal(error));
      return null;
    }
  }

  /** Deletes an old experiment of the lab; false when the orchestrator refused it. */
  async deleteExperiment(experimentId: string): Promise<boolean> {
    return this.runCommand(firstValueFrom(this.api.deleteExperiment(experimentId)));
  }

  async stopLabStep(experimentId: string): Promise<void> {
    await this.runCommand(firstValueFrom(this.api.stopLabStep(experimentId)));
  }

  async setPriority(taskId: string, priority: TaskPriority): Promise<void> {
    await this.runCommand(firstValueFrom(this.api.setPriority(taskId, priority)));
  }

  /** Kinds of work per agent for the new-task form (empty when the orchestrator is not reachable). */
  async loadTaskKinds(): Promise<Partial<Record<AgentRole, string[]>>> {
    try {
      return await firstValueFrom(this.api.loadTaskKinds());
    } catch {
      return {};
    }
  }

  private async runCommand(request: Promise<unknown>): Promise<boolean> {
    let ok = true;
    try {
      await request;
      this.errorState.set(null);
    } catch (error) {
      ok = false;
      this.errorState.set(this.describeRefusal(error));
    }
    await this.refresh();
    // Views that read more than the snapshot (task details, the Agent lab) read again.
    this.versionState.update(value => value + 1);
    return ok;
  }

  /** The orchestrator says why (Fastify: { message }); a person can act on that. */
  private describeRefusal(error: unknown): string {
    const message = (error as { error?: { message?: unknown } }).error?.message;
    return typeof message === 'string' && message
      ? `The orchestrator refused: ${message}`
      : 'The orchestrator rejected the command.';
  }

  private async refresh(): Promise<void> {
    try {
      const raw = await firstValueFrom(this.api.loadSnapshot());
      // An orchestrator of an older run still reports READY and TESTING (run-3, cases 20, 21).
      const snapshot = {
        ...raw,
        tasks: raw.tasks.map(task => ({ ...task, state: currentState(task.state) })),
      };
      this.snapshotState.set(snapshot);
      // A refused command stays visible; only the lost connection is over.
      if (this.errorState() === UNREACHABLE) this.errorState.set(null);
      this.approvalsState.set(
        snapshot.tasks.some(task => task.state === WAITING)
          ? await firstValueFrom(this.api.loadApprovals())
          : []
      );
    } catch {
      this.errorState.set(UNREACHABLE);
    }
  }

  private apply(event: FactoryEvent): void {
    if (event.type === EventType.RunUsage && event.runId) this.patchRun(event.runId, event.data);
    if (!REFRESH_ON.has(event.type)) return;
    this.versionState.update(value => value + 1);
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => void this.refresh(), REFRESH_DEBOUNCE_MS);
  }

  /** Live token and cost counters of a running run, without waiting for a refresh. */
  private patchRun(runId: string, data: Readonly<Record<string, unknown>>): void {
    this.snapshotState.update(snap => {
      if (!snap) return snap;
      const runs = snap.runs.map((run): Run =>
        run.id === runId
          ? {
              ...run,
              usage: data['usage'] as TokenUsage,
              costUsd: Number(data['costUsd']),
              turns: Number(data['turns']),
            }
          : run
      );
      return { ...snap, runs };
    });
  }
}
