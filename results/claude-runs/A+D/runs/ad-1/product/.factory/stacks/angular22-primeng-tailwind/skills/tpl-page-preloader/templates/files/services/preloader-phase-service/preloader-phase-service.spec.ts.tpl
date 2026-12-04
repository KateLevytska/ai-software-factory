import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { PRELOADER_CONFIG } from '../../config/preloader.config';
import { PreloaderPhase } from '../../models/preloader-phase.enum';
import { PreloaderPhaseService } from './preloader-phase-service';

describe('PreloaderPhaseService', () => {
  let service: PreloaderPhaseService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [PreloaderPhaseService] });
    service = TestBed.inject(PreloaderPhaseService);
  });

  afterEach(() => vi.useRealTimers());

  it('waits the delay before it shows, so nothing flashes', () => {
    service.setLoading(true);
    expect(service.phase()).toBe(PreloaderPhase.Waiting);

    vi.advanceTimersByTime(PRELOADER_CONFIG.showDelayMs - 1);
    expect(service.phase()).toBe(PreloaderPhase.Waiting);
    vi.advanceTimersByTime(1);
    expect(service.phase()).toBe(PreloaderPhase.Showing);
  });

  it('a load that ends within the delay never shows it', () => {
    service.setLoading(true);
    vi.advanceTimersByTime(PRELOADER_CONFIG.showDelayMs - 1);
    service.setLoading(false);
    expect(service.phase()).toBe(PreloaderPhase.Idle);

    vi.advanceTimersByTime(PRELOADER_CONFIG.minVisibleMs);
    expect(service.phase()).toBe(PreloaderPhase.Idle);
  });

  it('once shown it stays the minimum, then fades out and is gone', () => {
    service.setLoading(true);
    vi.advanceTimersByTime(PRELOADER_CONFIG.showDelayMs);
    vi.advanceTimersByTime(PRELOADER_CONFIG.minVisibleMs - 100);
    service.setLoading(false);
    expect(service.phase()).toBe(PreloaderPhase.Showing);

    vi.advanceTimersByTime(100);
    expect(service.phase()).toBe(PreloaderPhase.Leaving);
    vi.advanceTimersByTime(PRELOADER_CONFIG.fadeMs);
    expect(service.phase()).toBe(PreloaderPhase.Idle);
  });

  it('a load that outlasts the minimum fades out as soon as it ends', () => {
    service.setLoading(true);
    vi.advanceTimersByTime(PRELOADER_CONFIG.showDelayMs + PRELOADER_CONFIG.minVisibleMs);
    expect(service.phase()).toBe(PreloaderPhase.Showing);

    service.setLoading(false);
    expect(service.phase()).toBe(PreloaderPhase.Leaving);
  });

  it('a new load while shown keeps the preloader until that one ends', () => {
    service.setLoading(true);
    vi.advanceTimersByTime(PRELOADER_CONFIG.showDelayMs);
    service.setLoading(false);
    service.setLoading(true);
    vi.advanceTimersByTime(PRELOADER_CONFIG.minVisibleMs + PRELOADER_CONFIG.fadeMs);
    expect(service.phase()).toBe(PreloaderPhase.Showing);
  });

  it('its timers end with its owner', () => {
    service.setLoading(true);
    TestBed.resetTestingModule();
    expect(vi.getTimerCount()).toBe(0);
  });
});
