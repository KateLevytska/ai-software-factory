// B-22: the loop that runs the outbox worker and the photo sweep beside the API, on fake timers
// (a test never waits on the wall clock, BE-TEST-06).
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Deps } from '../../src/core/deps.ts';
import { startWorker } from '../../src/core/worker.ts';
import { testApp } from '../support/app.ts';

const OUTBOX_INTERVAL_MS = 2000;
const SWEEP_INTERVAL_MS = 3_600_000;

describe('startWorker', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('B-22 AC-3: runs the outbox every few seconds and the sweep every hour, reports a failure and stops on request @BKG-EVT-001', async () => {
    const app = await testApp();
    // A database that refuses every query: each run fails, and the loop must report it and go on.
    const broken = { ...app.deps, db: {} } as unknown as Deps;
    const failures: unknown[] = [];
    vi.useFakeTimers();

    const stop = startWorker(broken, error => failures.push(error));
    await vi.advanceTimersByTimeAsync(OUTBOX_INTERVAL_MS);
    expect(failures).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(OUTBOX_INTERVAL_MS);
    expect(failures).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(SWEEP_INTERVAL_MS);
    const afterSweep = failures.length;
    expect(afterSweep).toBeGreaterThan(2);

    stop();
    await vi.advanceTimersByTimeAsync(SWEEP_INTERVAL_MS);
    expect(failures).toHaveLength(afterSweep);
  });
});
