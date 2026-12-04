import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { AppRoute } from '@core/routing/app-route.enum';
import { CODE_TEXT } from '../../models/lab.constants';
import { classifyDiffLines } from '../../utils/classify-diff-lines.util';

/**
 * What an experiment's agents built: the files its branch changed against main, a file's diff,
 * and the branch served as a site in Product preview.
 */
@Component({
  selector: 'fc-experiment-code',
  imports: [Button, RouterLink],
  templateUrl: './experiment-code.html',
})
export class ExperimentCode {
  readonly experimentId = input.required<string>();
  readonly version = input(0);
  /** true: serve this experiment in Product preview; false: main again. */
  readonly served = output<boolean>();

  private readonly api = inject(FactoryApiService);
  protected readonly text = CODE_TEXT;
  protected readonly preview = ['/', AppRoute.Product];
  private readonly code = this.api.createLabCodeResource(this.experimentId, this.version);
  protected readonly changes = computed(() =>
    this.code.hasValue() ? this.code.value().changes : null
  );
  protected readonly loading = computed(() => this.code.isLoading());
  protected readonly path = signal<string | null>(null);
  private readonly file = computed(() => {
    const path = this.path();
    return path ? { experimentId: this.experimentId(), path } : null;
  });
  private readonly diffResource = this.api.createLabDiffResource(this.file);
  protected readonly diff = computed(() =>
    this.diffResource.hasValue() ? classifyDiffLines(this.diffResource.value().diff) : []
  );
}
