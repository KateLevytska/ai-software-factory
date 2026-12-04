import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import type { PreviewStatus } from '@contracts';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { PREVIEW_POLL_MS } from '@shared/config/console.config';
import { ProductPreviewService } from './product-preview-service';
import { PreviewServiceName, PreviewAction } from '@contracts';

const status: PreviewStatus = { available: true, revision: 'abc1234', services: [] };

describe('ProductPreviewService', () => {
  const api = {
    loadPreview: vi.fn(() => of(status)),
    sendPreviewCommand: vi.fn(() => of(status)),
  };
  let service: ProductPreviewService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    TestBed.configureTestingModule({ providers: [{ provide: FactoryApiService, useValue: api }] });
    service = TestBed.inject(ProductPreviewService);
  });

  afterEach(() => vi.useRealTimers());

  it('polls while watched, once for any number of watchers, and stops after the last one', async () => {
    const first = service.watch();
    const second = service.watch();
    await vi.advanceTimersByTimeAsync(PREVIEW_POLL_MS);
    expect(api.loadPreview).toHaveBeenCalledTimes(2);
    expect(service.status()).toEqual(status);
    first();
    await vi.advanceTimersByTimeAsync(PREVIEW_POLL_MS);
    expect(api.loadPreview).toHaveBeenCalledTimes(3);
    second();
    await vi.advanceTimersByTimeAsync(PREVIEW_POLL_MS * 3);
    expect(api.loadPreview).toHaveBeenCalledTimes(3);
  });

  it('applies a command and reports a rejected one', async () => {
    await service.runCommand(PreviewAction.Restart, PreviewServiceName.Backend);
    expect(api.sendPreviewCommand).toHaveBeenCalledWith('restart', 'backend');
    expect(service.busy()).toBe(false);
    api.sendPreviewCommand.mockReturnValueOnce(throwError(() => new Error('400')));
    await service.runCommand(PreviewAction.Start);
    expect(service.error()).toBe('The orchestrator rejected the command.');
  });
});
