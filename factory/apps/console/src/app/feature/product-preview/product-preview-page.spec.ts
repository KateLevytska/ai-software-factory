import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { PreviewService, PreviewStatus } from '@contracts';
import { of } from 'rxjs';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { ProductPreviewService } from '@core/preview/product-preview-service/product-preview-service';
import { ProductPreviewPage } from './product-preview-page';
import { PRODUCT_PREVIEW_TEXT } from './models/product-preview.constants';
import { PreviewServiceName, PreviewServiceState } from '@contracts';

const buildService = (
  name: PreviewService['name'],
  state: PreviewService['state']
): PreviewService => ({
  name,
  state,
  url: name === PreviewServiceName.Frontend ? 'http://localhost:4201' : 'http://localhost:3000',
  root: `${name}/`,
  startedAt: null,
  detail: state === PreviewServiceState.Failed ? 'exited (code 1); see its log' : null,
  log: name === PreviewServiceName.Backend ? ['$ npm run migrate', 'migrated'] : [],
});

describe('ProductPreviewPage', () => {
  let fixture: ComponentFixture<ProductPreviewPage>;
  const stop = vi.fn();
  const preview = {
    status: signal<PreviewStatus | null>(null),
    error: signal<string | null>(null),
    busy: signal(false),
    watch: vi.fn(() => stop),
    runCommand: vi.fn(async () => undefined),
    uploadAssets: vi.fn(async () => true),
  };

  const api = {
    loadAssets: vi.fn(() =>
      of([{ name: 'logo.svg', size: 120, url: '/api/project/assets/logo.svg' }])
    ),
    uploadAsset: vi.fn(() => of({ name: 'x.svg', size: 1, url: '/api/project/assets/x.svg' })),
    buildAssetUrl: (url: string) => url,
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [ProductPreviewPage],
      providers: [
        { provide: ProductPreviewService, useValue: preview },
        { provide: FactoryApiService, useValue: api },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ProductPreviewPage);
  });

  const readText = (): string => (fixture.nativeElement as HTMLElement).textContent;

  it('shows the running site in a frame and each dev server with its log', async () => {
    preview.status.set({
      available: true,
      revision: '0e33b43',
      services: [
        buildService(PreviewServiceName.Frontend, PreviewServiceState.Running),
        buildService(PreviewServiceName.Backend, PreviewServiceState.Running),
      ],
    });
    await fixture.whenStable();
    const frame: HTMLIFrameElement = (fixture.nativeElement as HTMLElement).querySelector(
      'iframe'
    )!;
    expect(frame.src).toBe('http://localhost:4201/');
    expect(readText()).toContain('0e33b43');
    const backend: HTMLElement = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-service="backend"]'
    )!;
    expect(backend.textContent).toContain(PRODUCT_PREVIEW_TEXT.states.running);
    expect(backend.querySelector('pre')?.textContent).toContain('migrated');
    expect(preview.watch).toHaveBeenCalledTimes(1);
  });

  it('explains a site that is not running and offers to start a failed server', async () => {
    preview.status.set({
      available: true,
      revision: null,
      services: [
        buildService(PreviewServiceName.Frontend, PreviewServiceState.Failed),
        buildService(PreviewServiceName.Backend, PreviewServiceState.Stopped),
      ],
    });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
    expect(readText()).toContain(PRODUCT_PREVIEW_TEXT.siteFailed);
    expect(readText()).toContain('exited (code 1)');
    const start: HTMLButtonElement = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-service="frontend"] button'
    )!;
    start.click();
    expect(preview.runCommand).toHaveBeenCalledWith('start', 'frontend');
  });

  it('says that the demo has no product to run', async () => {
    preview.status.set({ available: false, revision: null, services: [] });
    await fixture.whenStable();
    expect(readText()).toContain(PRODUCT_PREVIEW_TEXT.unavailable);
  });

  it('shows the brand assets the product owner provided', async () => {
    await fixture.whenStable();
    const brand: HTMLElement = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-brand]'
    )!;
    expect(brand.querySelector('img')?.getAttribute('src')).toBe('/api/project/assets/logo.svg');
    expect(brand.textContent).toContain('logo.svg');
  });

  it('stops polling when the page is left', () => {
    fixture.destroy();
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
