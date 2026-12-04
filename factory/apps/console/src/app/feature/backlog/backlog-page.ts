import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import type { TaskPriority } from '@contracts';
import { RouterLink } from '@angular/router';
import { ClockService } from '@core/clock/clock-service/clock-service';
import { AppRoute } from '@core/routing/app-route.enum';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import type { CardDecisionKind } from '@shared/models/board-card.model';
import { buildBacklogItems } from '@shared/utils/build-backlog-items.util';
import { BoardCard } from '@shared/ui/board-card/board-card';
import { BACKLOG_TEXT } from './models/backlog.constants';
import type { BacklogItemViewModel } from '@shared/models/backlog.model';

/**
 * The backlog, apart from the board like in Jira (run-3, case 20): tasks in CREATED, in the
 * order the Factory will take them (priority, then id), each with the tasks it still waits for.
 * Each task is the same card as on the board, with its priority and comments (case 39).
 */
@Component({
  selector: 'fc-backlog-page',
  imports: [RouterLink, BoardCard],
  // The page is the flex column itself: its states are top-level guards (FE-CQ-03).
  host: { class: 'flex flex-col gap-6' },
  templateUrl: './backlog-page.html',
})
export class BacklogPage {
  private readonly state = inject(FactoryStateService);
  private readonly clock = inject(ClockService);

  protected readonly text = BACKLOG_TEXT;
  protected readonly home = ['/', AppRoute.Home];
  protected readonly loaded = computed(() => this.state.snapshot() !== null);
  /** The card whose comment form is open. */
  protected readonly commenting = signal<string | null>(null);

  constructor() {
    // The timers on the cards tick while the page is open.
    inject(DestroyRef).onDestroy(this.clock.watch());
  }

  protected readonly items = computed<BacklogItemViewModel[]>(() => {
    const snapshot = this.state.snapshot();
    return buildBacklogItems({
      tasks: this.state.tasks(),
      runs: this.state.runs(),
      project: snapshot?.project ?? { running: false },
      now: this.clock.now(),
    });
  });

  /** `Backlog · 3 tasks` once the snapshot is read. */
  protected readonly heading = computed(() =>
    this.loaded()
      ? `${this.text.title} · ${this.items().length} ${this.text.count}`
      : this.text.title
  );

  protected toggleComment(taskId: string): void {
    this.commenting.update(open => (open === taskId ? null : taskId));
  }

  protected decide(taskId: string, decision: { kind: CardDecisionKind; comment: string }): void {
    void this.state.decide(taskId, decision);
    this.commenting.set(null);
  }

  protected prioritize(taskId: string, priority: TaskPriority): void {
    void this.state.setPriority(taskId, priority);
  }
}
