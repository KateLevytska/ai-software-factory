import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { FactoryMode, ProviderKind, type ProjectSummary } from '@contracts';
import { StreamStatus } from '@core/realtime/stream-status.enum';
import { AppRoute } from '@core/routing/app-route.enum';
import { MaybeLink } from '@shared/ui/maybe-link/maybe-link';
import { ModeSwitch } from '@shared/ui/mode-switch/mode-switch';
import { OVERVIEW_TEXT } from '../../models/overview.constants';

/**
 * The project at the top of the overview: what it is, the connection, the mode and the controls
 * that start, pause or reset it, and why nothing runs while it is paused or manual.
 */
@Component({
  selector: 'fc-project-header',
  imports: [Button, MaybeLink, ModeSwitch, RouterLink],
  templateUrl: './project-header.html',
  host: { class: 'flex flex-col gap-6' },
})
export class ProjectHeader {
  readonly project = input.required<ProjectSummary>();
  readonly connection = input.required<StreamStatus>();
  readonly started = output<void>();
  readonly paused = output<void>();
  readonly resetRequested = output<void>();
  readonly modeChanged = output<FactoryMode>();

  protected readonly text = OVERVIEW_TEXT;
  protected readonly lab = ['/', AppRoute.Lab];
  /** Manual: the Factory starts nothing by itself; agents start from the Agent lab (run-5). */
  protected readonly mode = computed(() => this.project().mode ?? FactoryMode.Auto);
  protected readonly isManual = computed(() => this.mode() === FactoryMode.Manual);
  protected readonly pausedText = computed(() =>
    this.isManual() ? this.text.manualBanner : this.text.pausedBanner
  );
  protected readonly isLive = computed(() => this.connection() === StreamStatus.Open);
  /** Only the demo's fake provider can be reset to its seed. */
  protected readonly isFake = computed(() => this.project().provider === ProviderKind.Fake);
  protected readonly repository = computed(() => {
    const repository = this.project().repository;
    return repository
      ? { label: this.text.repository[repository.mode], url: repository.url ?? null }
      : null;
  });
}
