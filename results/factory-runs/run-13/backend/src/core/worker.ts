// The loop that runs the outbox worker and the photo sweep beside the API (started by `server.ts`,
// never by tests: they call `handleDueEvents` and `removeUntakenPhotos` with their own clock).
import type { Deps } from './deps.ts';
import { handleDueEvents } from './outbox.ts';
import { removeUntakenPhotos } from './photo-sweep.ts';

const OUTBOX_INTERVAL_MS = 2000;
const SWEEP_INTERVAL_MS = 3_600_000;

/** Runs the work again after the interval, whether it worked or not; stopping clears the timer. */
function runRepeatedly(
  work: () => Promise<unknown>,
  intervalMs: number,
  onError: (e: unknown) => void
) {
  const timer = setInterval(() => {
    work().catch(onError);
  }, intervalMs);
  timer.unref();
  return timer;
}

/** Starts the worker; the returned function stops it. */
export function startWorker(deps: Deps, onError: (error: unknown) => void): () => void {
  const timers = [
    runRepeatedly(() => handleDueEvents(deps, onError), OUTBOX_INTERVAL_MS, onError),
    runRepeatedly(() => removeUntakenPhotos(deps), SWEEP_INTERVAL_MS, onError),
  ];
  return () => timers.forEach(timer => clearInterval(timer));
}
