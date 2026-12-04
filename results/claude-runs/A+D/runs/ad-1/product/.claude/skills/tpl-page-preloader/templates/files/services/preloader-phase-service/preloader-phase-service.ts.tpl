import { DestroyRef, Service, inject, signal } from '@angular/core';
import { PRELOADER_CONFIG } from '../../config/preloader.config';
import { PreloaderPhase } from '../../models/preloader-phase.enum';

/**
 * The timing of one page preloader: a load that ends within the delay shows nothing; one that
 * lasts shows the preloader for at least the minimum, then fades it out. Provided by the preloader
 * itself, so each has its own timers, which end with it.
 */
@Service()
export class PreloaderPhaseService {
  private readonly phaseState = signal(PreloaderPhase.Idle);
  private loading = false;
  private minimumPassed = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  readonly phase = this.phaseState.asReadonly();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearTimer());
  }

  /** Tells the page's loading began or ended; the phase follows after the waits. */
  setLoading(loading: boolean): void {
    this.loading = loading;
    if (loading) this.start();
    else this.finish();
  }

  private start(): void {
    const phase = this.phaseState();
    if (phase === PreloaderPhase.Waiting) return;
    if (phase === PreloaderPhase.Showing) {
      this.startMinimumTimer();
      return;
    }
    this.clearTimer();
    this.phaseState.set(PreloaderPhase.Waiting);
    this.timer = setTimeout(() => this.show(), PRELOADER_CONFIG.showDelayMs);
  }

  private finish(): void {
    const phase = this.phaseState();
    if (phase === PreloaderPhase.Waiting) {
      this.clearTimer();
      this.phaseState.set(PreloaderPhase.Idle);
    } else if (phase === PreloaderPhase.Showing && this.minimumPassed) {
      this.startLeaving();
    }
  }

  private show(): void {
    this.phaseState.set(PreloaderPhase.Showing);
    this.startMinimumTimer();
  }

  private startMinimumTimer(): void {
    this.clearTimer();
    this.minimumPassed = false;
    this.timer = setTimeout(() => {
      this.minimumPassed = true;
      if (!this.loading) this.startLeaving();
    }, PRELOADER_CONFIG.minVisibleMs);
  }

  private startLeaving(): void {
    this.clearTimer();
    this.phaseState.set(PreloaderPhase.Leaving);
    this.timer = setTimeout(
      () => this.phaseState.set(PreloaderPhase.Idle),
      PRELOADER_CONFIG.fadeMs
    );
  }

  private clearTimer(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }
}
