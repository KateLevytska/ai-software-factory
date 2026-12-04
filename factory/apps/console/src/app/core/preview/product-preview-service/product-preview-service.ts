import { Service, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { PreviewAction, PreviewServiceName, PreviewStatus } from '@contracts';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { PREVIEW_POLL_MS } from '@shared/config/console.config';

/** State of the running product (dev servers of the product repository), read while a view watches it. */
@Service()
export class ProductPreviewService {
  private readonly api = inject(FactoryApiService);
  private readonly statusState = signal<PreviewStatus | null>(null);
  private readonly errorState = signal<string | null>(null);
  private readonly busyState = signal(false);
  private timer: ReturnType<typeof setInterval> | null = null;
  private watchers = 0;

  readonly status = this.statusState.asReadonly();
  readonly error = this.errorState.asReadonly();
  /** True while a start, stop or restart is being applied. */
  readonly busy = this.busyState.asReadonly();

  /** Polls the status while at least one view watches it; call the returned function to stop. */
  watch(): () => void {
    this.watchers++;
    if (!this.timer) {
      void this.refresh();
      this.timer = setInterval(() => void this.refresh(), PREVIEW_POLL_MS);
    }
    return () => {
      this.watchers = Math.max(0, this.watchers - 1);
      if (this.watchers === 0 && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    };
  }

  async runCommand(action: PreviewAction, service?: PreviewServiceName): Promise<void> {
    this.busyState.set(true);
    try {
      this.statusState.set(await firstValueFrom(this.api.sendPreviewCommand(action, service)));
      this.errorState.set(null);
    } catch {
      this.errorState.set('The orchestrator rejected the command.');
    } finally {
      this.busyState.set(false);
    }
  }

  /** Uploads brand files one by one (the server keeps one list of assets); true when every one arrived. */
  async uploadAssets(files: readonly File[]): Promise<boolean> {
    let allArrived = true;
    for (const file of files) allArrived = (await this.uploadAsset(file)) && allArrived;
    return allArrived;
  }

  private async uploadAsset(file: File): Promise<boolean> {
    try {
      await firstValueFrom(this.api.uploadAsset(file));
      return true;
    } catch {
      return false;
    }
  }

  async refresh(): Promise<void> {
    try {
      this.statusState.set(await firstValueFrom(this.api.loadPreview()));
      this.errorState.set(null);
    } catch {
      this.errorState.set('The orchestrator is not reachable.');
    }
  }
}
