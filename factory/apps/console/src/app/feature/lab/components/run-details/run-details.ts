import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Button } from 'primeng/button';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { RUN_DETAILS_TEXT } from '../../models/lab.constants';
import type { LabStepRow } from '../../models/lab.model';
import { describeRunAnalytics } from '../../utils/describe-run-analytics.util';

/** A finding the owner judges incorrect, with why. */
export interface IncorrectFinding {
  readonly index: number;
  readonly reason: string;
}

/**
 * Under a step: what its run did and cost, the prompt its agent got (read when opened), and for a
 * review its report, where a finding can be judged incorrect.
 */
@Component({
  selector: 'fc-run-details',
  imports: [Button],
  templateUrl: './run-details.html',
})
export class RunDetails {
  readonly row = input.required<LabStepRow>();
  readonly incorrect = output<IncorrectFinding>();

  protected readonly text = RUN_DETAILS_TEXT;
  protected readonly lines = computed(() => {
    const analytics = this.row().analytics;
    return analytics ? describeRunAnalytics(analytics) : [];
  });
  /** The prompt is read only when the person opens it. */
  private readonly promptRunId = signal<string | null>(null);
  private readonly promptResource = inject(FactoryApiService).createRunPromptResource(
    this.promptRunId
  );
  protected readonly prompt = computed(() =>
    this.promptResource.hasValue() ? this.promptResource.value().prompt : null
  );
  protected readonly promptLoading = computed(() => this.promptResource.isLoading());
  /** The finding whose reason is being written. */
  protected readonly judging = signal<number | null>(null);
  protected readonly reason = signal('');

  protected openPrompt(open: boolean): void {
    if (open) this.promptRunId.set(this.row().runId);
  }

  protected startJudging(index: number): void {
    this.judging.set(index);
    this.reason.set('');
  }

  protected saveJudgement(): void {
    const index = this.judging();
    const reason = this.reason().trim();
    if (index === null || !reason) return;
    this.incorrect.emit({ index, reason });
    this.judging.set(null);
  }
}
