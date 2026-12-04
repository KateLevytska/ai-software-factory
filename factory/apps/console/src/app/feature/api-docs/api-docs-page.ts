import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { firstValueFrom } from 'rxjs';
import type { ApiTryRequest, ContractView } from '@contracts';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { AppRoute } from '@core/routing/app-route.enum';
import { FactoryStateService } from '@core/state/factory-state-service/factory-state-service';
import { openApiGroups } from '@shared/utils/open-api-groups.util';
import { openApiSchemas } from '@shared/utils/open-api-schemas.util';
import { checkOperationReadiness } from '@shared/utils/check-operation-readiness.util';
import { buildReadyGroups } from '@shared/utils/build-ready-groups.util';
import { ApiOperation } from './components/api-operation/api-operation';
import { ApiSchema } from './components/api-schema/api-schema';
import { API_DOCS_TEXT, STATUS_CLASS_TONE } from './models/api-docs.constants';
import type { ApiAttemptViewModel } from './models/api-docs.model';
import { PreviewServiceState } from '@contracts';
import {
  HTTP_STATUS_CLASS_SIZE,
  HttpStatus,
  SERVER_ERROR_CLASS,
} from '@shared/models/http-status.enum';

/**
 * API docs of the product (run-3, cases 28, 47, 48): every operation of the approved contract
 * (contracts/openapi.yaml) with how far it is built, a form that sends it to the running backend,
 * and the contract's schemas.
 */
@Component({
  selector: 'fc-api-docs-page',
  imports: [Button, RouterLink, ApiOperation, ApiSchema],
  // The page is the flex column itself: its states are top-level guards (FE-CQ-03).
  host: { class: 'flex flex-col gap-6' },
  templateUrl: './api-docs-page.html',
})
export class ApiDocsPage {
  private readonly api = inject(FactoryApiService);
  private readonly state = inject(FactoryStateService);

  protected readonly text = API_DOCS_TEXT;
  protected readonly previewLink = ['/', AppRoute.Product];
  protected readonly view = signal<ContractView | null>(null);
  /** Why the contract could not be read: no answer, or an orchestrator without the API docs. */
  protected readonly failed = signal<string | null>(null);
  protected readonly token = signal('');
  /** Shows only the operations whose task is done (case 48). */
  protected readonly readyOnly = signal(false);
  /** The last request of each operation, by operation id. */
  protected readonly attempts = signal<Readonly<Record<string, ApiAttemptViewModel>>>({});
  private readonly readiness = computed(() => checkOperationReadiness(this.state.tasks()));
  protected readonly groups = computed(() =>
    buildReadyGroups(
      openApiGroups(this.view()?.contract ?? null),
      this.readiness(),
      this.readyOnly()
    )
  );
  protected readonly schemas = computed(() => openApiSchemas(this.view()?.contract ?? null));
  protected readonly secured = computed(() =>
    this.groups()
      .flatMap(group => group.operations)
      .some(item => item.operation.secured)
  );
  protected readonly live = computed(
    () => this.view()?.backend?.state === PreviewServiceState.Running
  );
  /** File, title, version and size of the contract, as one line. */
  protected readonly summary = computed(() => {
    const view = this.view();
    if (!view?.available) return null;
    const info = (view.contract?.['info'] ?? {}) as { title?: string; version?: string };
    const count = openApiGroups(view.contract).reduce(
      (total, group) => total + group.operations.length,
      0
    );
    return [view.file, info.title, info.version, `${count} ${this.text.operations}`]
      .filter(Boolean)
      .join(' · ');
  });

  constructor() {
    void this.load();
  }

  /** Sends one request through the orchestrator to the running backend. */
  protected async send(operationId: string, request: ApiTryRequest): Promise<void> {
    const set = (attempt: ApiAttemptViewModel) =>
      this.attempts.update(all => ({ ...all, [operationId]: attempt }));
    set({ sending: true, answer: null, failure: null });
    try {
      const answer = await firstValueFrom(this.api.tryRequest(request));
      set({
        sending: false,
        answer: {
          ...answer,
          tone:
            STATUS_CLASS_TONE[Math.floor(answer.status / HTTP_STATUS_CLASS_SIZE)] ??
            STATUS_CLASS_TONE[SERVER_ERROR_CLASS],
          pretty: formatJson(answer.body),
        },
        failure: null,
      });
    } catch (error) {
      set({ sending: false, answer: null, failure: describeFailure(error) });
    }
  }

  protected async load(): Promise<void> {
    this.failed.set(null);
    try {
      this.view.set(await firstValueFrom(this.api.loadContract()));
    } catch (error) {
      const outdated = error instanceof HttpErrorResponse && error.status === HttpStatus.NotFound;
      this.failed.set(outdated ? this.text.outdated : this.text.failed);
    }
  }
}

/** JSON indented; anything else as it came. */
function formatJson(body: string): string {
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}

/** The orchestrator's message for a refused request (e.g. the backend is not running). */
function describeFailure(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) return String(error);
  const body = error.error as { message?: unknown } | null;
  return typeof body?.message === 'string' ? body.message : error.message;
}
