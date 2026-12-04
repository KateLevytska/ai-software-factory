import { Service, signal } from '@angular/core';
import { TICK_MS } from '@shared/config/console.config';

/** The current time as a signal, ticking every second while a view watches it (timers, elapsed times). */
@Service()
export class ClockService {
  private readonly nowState = signal(Date.now());
  private timer: ReturnType<typeof setInterval> | null = null;
  private watchers = 0;

  readonly now = this.nowState.asReadonly();

  /** Ticks while at least one view watches; call the returned function to stop. */
  watch(): () => void {
    this.watchers++;
    if (!this.timer) this.timer = setInterval(() => this.nowState.set(Date.now()), TICK_MS);
    return () => {
      this.watchers = Math.max(0, this.watchers - 1);
      if (this.watchers === 0 && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    };
  }
}
