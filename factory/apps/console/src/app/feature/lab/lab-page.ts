import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FactoryMode } from '@contracts';
import type {
  AgentPromptTexts,
  AgentRole,
  LabStepRequest,
  NewLabExperimentRequest,
  NewLabRunRequest,
} from '@contracts';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { ClockService } from '@core/clock/clock-service/clock-service';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import { ModeSwitch } from '@shared/ui/mode-switch/mode-switch';
import { AgentAnalyticsTable } from './components/agent-analytics/agent-analytics';
import { ExperimentCard } from './components/experiment-card/experiment-card';
import { ReviewCases } from './components/review-cases/review-cases';
import type { IncorrectFinding } from './components/run-details/run-details';
import { LabLauncher } from './components/lab-launcher/lab-launcher';
import { LAB_TEXT } from './models/lab.constants';
import type { LabGroup } from './models/lab.model';
import { buildLabCard } from './utils/build-lab-card.util';
import { listBaseOptions } from './utils/list-base-options.util';
import { readBaseChoice } from './utils/read-base-choice.util';
import { groupLabCards } from './utils/group-lab-cards.util';
import { omitKey } from '@shared/utils/omit-key.util';

/**
 * Agent lab (run-5): the person starts one agent on one task, then the next agent on the same
 * work, to judge each agent by itself. Manual mode keeps the Factory from starting the backlog.
 */
@Component({
  selector: 'fc-lab-page',
  imports: [ModeSwitch, LabLauncher, ExperimentCard, AgentAnalyticsTable, ReviewCases],
  // The page is the flex column itself: its states are top-level guards (FE-CQ-03).
  host: { class: 'flex flex-col gap-6' },
  templateUrl: './lab-page.html',
})
export class LabPage {
  private readonly state = inject(FactoryStateService);
  private readonly clock = inject(ClockService);
  private readonly api = inject(FactoryApiService);
  private readonly lab = this.api.createLabResource(this.state.version);
  private readonly plans = this.api.createLabRunsResource(this.state.version);
  protected readonly version = this.state.version;
  protected readonly analyticsUrls = this.api.buildAnalyticsUrls();
  /** The next agent's prompt per experiment, while the person reads or edits it. */
  protected readonly drafts = signal<Readonly<Record<string, AgentPromptTexts>>>({});

  protected readonly text = LAB_TEXT;
  protected readonly error = this.state.error;
  protected readonly view = computed(() => (this.lab.hasValue() ? this.lab.value() : null));
  protected readonly failed = computed(() => this.lab.error() !== undefined && !this.view());
  protected readonly mode = computed(() => this.view()?.mode ?? FactoryMode.Auto);
  protected readonly isAuto = computed(() => this.mode() === FactoryMode.Auto);
  protected readonly tasks = this.state.tasks;
  /** The autopilot's plan of each experiment that has one. */
  protected readonly planOf = computed(() => {
    const plans = this.plans.hasValue() ? this.plans.value() : [];
    return Object.fromEntries(plans.map(plan => [plan.experimentId, plan]));
  });
  /** Where a drafted task's code may start: the skeleton, an experiment's branch, main. */
  protected readonly baseOptions = computed(() => listBaseOptions(this.view()?.experiments ?? []));
  protected readonly groups = computed<LabGroup[]>(() => {
    const now = this.clock.now();
    const view = this.view();
    const analytics = view?.analytics.runs ?? [];
    const cards = (view?.experiments ?? []).map(experiment =>
      buildLabCard(experiment, { analytics, now })
    );
    return groupLabCards(cards, this.tasks());
  });

  constructor() {
    // Timers of running steps tick while the page is open.
    inject(DestroyRef).onDestroy(this.clock.watch());
  }

  protected setMode(mode: FactoryMode): void {
    void this.state.setMode(mode);
  }

  protected stopPlan(id: string): void {
    void this.state.stopLabRun(id);
  }

  protected launch(request: NewLabExperimentRequest | NewLabRunRequest): void {
    if ('plan' in request) void this.state.createLabRun(request);
    else void this.state.createExperiment(request);
  }

  /** The analyst's drafted task runs on the code base the person chose, its agent started at once. */
  protected adopt(experimentId: string, role: AgentRole | null, base: string): void {
    if (!role) return;
    void this.state.adoptLabDraft(experimentId, { base: readBaseChoice(base), start: { role } });
  }

  protected runNext(experimentId: string, request: LabStepRequest): void {
    void this.state.startLabStep(experimentId, request).then(started => {
      if (started) this.dismissPrompt(experimentId);
    });
  }

  protected showPrompt(experimentId: string, request: LabStepRequest): void {
    void this.state.previewLabPrompt(experimentId, request).then(prompt => {
      if (prompt) this.drafts.update(drafts => ({ ...drafts, [experimentId]: prompt }));
    });
  }

  protected dismissPrompt(experimentId: string): void {
    this.drafts.update(drafts => omitKey(drafts, experimentId));
  }

  protected judge(runId: string, finding: IncorrectFinding): void {
    void this.state.markIncorrect(runId, {
      index: finding.index,
      request: { reason: finding.reason },
    });
  }

  protected serve(experimentId: string, served: boolean): void {
    void this.state.serveExperiment(served ? experimentId : null);
  }

  protected remove(experimentId: string): void {
    void this.state.deleteExperiment(experimentId).then(() => this.dismissPrompt(experimentId));
  }

  protected stop(experimentId: string): void {
    void this.state.stopLabStep(experimentId);
  }
}
