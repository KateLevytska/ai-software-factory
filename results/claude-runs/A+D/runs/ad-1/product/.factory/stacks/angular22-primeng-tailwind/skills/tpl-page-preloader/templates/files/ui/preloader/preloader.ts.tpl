import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { PRELOADER_CONFIG } from '../../config/preloader.config';
import { PreloaderPhase } from '../../models/preloader-phase.enum';
import { PRELOADER_TEXT } from '../../models/preloader.constants';
import { PreloaderPhaseService } from '../../services/preloader-phase-service/preloader-phase-service';
import { MotionDuration } from '../motion-duration/motion-duration';

/**
 * The page-level loading state: the brand's own logo (PRODUCT_CONFIG.brand.logo) pulsing, centred
 * in the page's content. It wraps what the page shows once loaded:
 * the preloader fades in only if loading lasts (no flash), stays for a minimum, and fades out as
 * the content fades in. With reduced motion (`motion-reduce:`) nothing pulses or fades. A list keeps its skeleton cards.
 */
@Component({
  selector: '__prefix__-preloader',
  imports: [MotionDuration, NgOptimizedImage],
  templateUrl: './preloader.html',
  providers: [PreloaderPhaseService],
  host: { class: 'relative block', '[class.min-h-80]': '!isIdle()' },
})
export class Preloader {
  /** True while the page reads the data it shows. */
  readonly loading = input.required<boolean>();

  private readonly phases = inject(PreloaderPhaseService);

  protected readonly text = PRELOADER_TEXT;
  protected readonly config = PRELOADER_CONFIG;
  protected readonly isIdle = computed(() => this.phases.phase() === PreloaderPhase.Idle);
  protected readonly isLeaving = computed(() => this.phases.phase() === PreloaderPhase.Leaving);
  protected readonly isLoaderShown = computed(
    () => this.phases.phase() === PreloaderPhase.Showing || this.isLeaving()
  );
  protected readonly isContentShown = computed(() => this.isIdle() || this.isLeaving());
  /** The logo did not load: no empty frame, the hidden label still announces the loading (FE-PERF-05). */
  protected readonly isLogoHidden = signal(false);

  constructor() {
    effect(() => {
      const loading = this.loading();
      untracked(() => this.phases.setLoading(loading));
    });
  }

  protected hideLogo(): void {
    this.isLogoHidden.set(true);
  }
}
