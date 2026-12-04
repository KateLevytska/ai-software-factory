import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ClockService } from './clock-service';

describe('ClockService', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('ticks every second while watched and stops after the last watcher', () => {
    const clock = TestBed.inject(ClockService);
    const start = clock.now();
    const stop = clock.watch();
    vi.advanceTimersByTime(3000);
    expect(clock.now() - start).toBeGreaterThanOrEqual(3000);
    stop();
    const stopped = clock.now();
    vi.advanceTimersByTime(3000);
    expect(clock.now()).toBe(stopped);
  });
});
