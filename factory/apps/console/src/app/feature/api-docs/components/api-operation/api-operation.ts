import { Component, computed, input, output, signal } from '@angular/core';
import { Button } from 'primeng/button';
import type { ApiTryRequest } from '@contracts';
import { buildRequestPath } from '@shared/utils/build-request-path.util';
import type { OperationReadiness } from '@shared/models/api-readiness.model';
import { API_READINESS_PRESENTATION } from '@shared/models/api-readiness.constants';
import { ApiReadiness } from '@shared/models/api-readiness.enum';
import { TONE_BACKGROUND } from '@shared/models/tone.constants';
import type { ApiOperationViewModel } from '@shared/models/open-api.model';
import { API_DOCS_TEXT, METHOD_TONE } from '../../models/api-docs.constants';
import type { ApiAttemptViewModel } from '../../models/api-docs.model';
import { buildRequestHeaders } from '@shared/utils/build-request-headers.util';

/** One operation of the contract: what it takes and answers, and a form to try it. */
@Component({
  selector: 'fc-api-operation',
  imports: [Button],
  templateUrl: './api-operation.html',
})
export class ApiOperation {
  readonly operation = input.required<ApiOperationViewModel>();
  /** How far the operation is built and by which task (case 48). */
  readonly readiness = input<OperationReadiness>({ readiness: ApiReadiness.Unplanned, task: '' });
  /** The backend runs: requests can be sent. */
  readonly live = input(false);
  /** Bearer token for operations that need a signed-in user. */
  readonly token = input('');
  /** The last request of this operation: sending, its answer or why it failed. */
  readonly attempt = input<ApiAttemptViewModel | null>(null);
  readonly sent = output<ApiTryRequest>();

  protected readonly text = API_DOCS_TEXT;
  protected readonly built = computed(() => ({
    ...API_READINESS_PRESENTATION[this.readiness().readiness],
    background: TONE_BACKGROUND[API_READINESS_PRESENTATION[this.readiness().readiness].tone],
    task: this.readiness().task,
  }));
  /** `Request body · required · SignInRequest` as one line. */
  protected readonly bodyLabel = computed(() => {
    const body = this.operation().body;
    return [this.text.body, body?.required ? this.text.required : null, body?.schema]
      .filter(Boolean)
      .join(' · ');
  });
  protected readonly methodTone = computed(
    () => METHOD_TONE[this.operation().method] ?? 'bg-canvas-muted'
  );
  /** Values typed in the form, by `in:name`. */
  private readonly values = signal<Readonly<Record<string, string>>>({});
  private readonly bodyText = signal<string | null>(null);
  protected readonly body = computed(() => this.bodyText() ?? this.operation().body?.example ?? '');
  /** Untouched required fields send their example, like the form shows them. */
  private readonly filled = computed<Readonly<Record<string, string>>>(() =>
    Object.fromEntries(
      this.operation().parameters.map(parameter => {
        const key = `${parameter.in}:${parameter.name}`;
        return [key, this.values()[key] ?? (parameter.required ? parameter.example : '')];
      })
    )
  );
  protected readonly path = computed(() => buildRequestPath(this.operation(), this.filled()));
  /** The parameters with their form key (`in:name`) and what was typed for each. */
  protected readonly parameterFields = computed(() =>
    this.operation().parameters.map(parameter => {
      const key = `${parameter.in}:${parameter.name}`;
      return { parameter, key, value: this.filled()[key] ?? '' };
    })
  );

  protected set(key: string, value: string): void {
    this.values.update(item => ({ ...item, [key]: value }));
  }

  protected setBody(value: string): void {
    this.bodyText.set(value);
  }

  protected send(): void {
    const op = this.operation();
    this.sent.emit({
      method: op.method,
      path: this.path(),
      body: op.body ? this.body() : null,
      headers: buildRequestHeaders(op, this.filled(), this.token().trim()),
    });
  }
}
