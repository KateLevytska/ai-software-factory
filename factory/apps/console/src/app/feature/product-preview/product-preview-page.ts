import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';
import { Button } from 'primeng/button';
import { firstValueFrom } from 'rxjs';
import type { BrandAsset } from '@contracts';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { ProductPreviewService } from '@core/preview/product-preview-service/product-preview-service';
import { BrandAssets } from './components/brand-assets/brand-assets';
import { PreviewServer } from './components/preview-server/preview-server';
import {
  PREVIEW_STATE_TONE,
  PREVIEW_VIEWPORTS,
  PRODUCT_PREVIEW_TEXT,
  type PreviewViewport,
} from './models/product-preview.constants';
import type { BrandAssetViewModel, PreviewServerViewModel } from './models/product-preview.model';
import { PreviewAction, PreviewServiceName, PreviewServiceState } from '@contracts';

/** The product under construction, running: its site in a frame, its dev servers and their logs. */
import { SiteFrame } from '@shared/ui/site-frame/site-frame';
@Component({
  selector: 'fc-product-preview-page',
  imports: [Button, BrandAssets, PreviewServer, SiteFrame],
  // The page is the flex column itself: its states are top-level guards (FE-CQ-03).
  host: { class: 'flex flex-col gap-6' },
  templateUrl: './product-preview-page.html',
})
export class ProductPreviewPage {
  private readonly preview = inject(ProductPreviewService);
  private readonly api = inject(FactoryApiService);
  private readonly assetList = signal<readonly BrandAsset[]>([]);

  /** Brand assets the product owner provided, with the address of each picture. */
  protected readonly assets = computed<BrandAssetViewModel[]>(() =>
    this.assetList().map(asset => ({ name: asset.name, src: this.api.buildAssetUrl(asset.url) }))
  );
  protected readonly assetError = signal(false);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly text = PRODUCT_PREVIEW_TEXT;
  protected readonly action = PreviewAction;
  protected readonly viewports = PREVIEW_VIEWPORTS;
  protected readonly status = this.preview.status;
  protected readonly error = this.preview.error;
  protected readonly busy = this.preview.busy;
  protected readonly viewportOptions: readonly PreviewViewport[] = ['desktop', 'tablet', 'mobile'];
  protected readonly viewport = signal<PreviewViewport>('desktop');
  /** Bumped by "Reload": a new frame URL makes the browser load the site again. */
  private readonly reloads = signal(0);

  protected readonly services = computed(() => this.status()?.services ?? []);
  protected readonly frontend = computed(
    () => this.services().find(service => service.name === PreviewServiceName.Frontend) ?? null
  );
  /** One card per dev server, with everything the template shows (no calls in templates). */
  protected readonly cards = computed<PreviewServerViewModel[]>(() =>
    this.services().map(service => ({
      service,
      label: this.text.services[service.name],
      state: this.text.states[service.state],
      tone: PREVIEW_STATE_TONE[service.state],
      idle:
        service.state === PreviewServiceState.Stopped ||
        service.state === PreviewServiceState.Failed,
      log: service.log.length ? service.log.join('\n') : this.text.logEmpty,
    }))
  );
  protected readonly allStopped = computed(() =>
    this.services().every(
      service =>
        service.state === PreviewServiceState.Stopped ||
        service.state === PreviewServiceState.Failed
    )
  );
  /** The site address while it runs; a string, so a status poll with the same address changes nothing. */
  private readonly siteSrc = computed(() => {
    const site = this.frontend();
    if (site?.state !== PreviewServiceState.Running) return null;
    const reload = this.reloads();
    return reload ? `${site.url}/?reload=${reload}` : site.url;
  });
  /**
   * The frame URL, trusted because it comes from the orchestrator, not from a user. It changes only
   * with the address (start, reload): a new value would load the site again.
   */
  protected readonly frameUrl = computed<SafeResourceUrl | null>(() => {
    const src = this.siteSrc();
    return src ? this.sanitizer.bypassSecurityTrustResourceUrl(src) : null;
  });

  constructor() {
    inject(DestroyRef).onDestroy(this.preview.watch());
    void this.loadAssets();
  }

  /** Uploads the chosen files, then reads the list again. */
  protected async upload(files: readonly File[]): Promise<void> {
    this.assetError.set(!(await this.preview.uploadAssets(files)));
    await this.loadAssets();
  }

  private async loadAssets(): Promise<void> {
    try {
      this.assetList.set(await firstValueFrom(this.api.loadAssets()));
    } catch {
      this.assetList.set([]);
    }
  }

  protected runCommand(action: PreviewAction, service?: PreviewServiceName): void {
    void this.preview.runCommand(action, service);
  }

  protected reload(): void {
    this.reloads.update(value => value + 1);
  }
}
