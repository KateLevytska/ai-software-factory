import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { PRELOADER_CONFIG } from '../../config/preloader.config';
import { PreloaderPhase } from '../../models/preloader-phase.enum';
import { PRELOADER_TEXT } from '../../models/preloader.constants';
import { PreloaderPhaseService } from '../../services/preloader-phase-service/preloader-phase-service';
import { MotionDuration } from '../motion-duration/motion-duration';

/**
 * The page-level loading state (`ht-preloader`): the brand mark, whose halves pulse one after
 * another, centred where the content will be, with a `status` role and a hidden label. It wraps what
 * the page shows once loaded: the preloader appears only if loading lasts past `ui.loader.delayMs`
 * (no flash), stays at least `ui.loader.minimumMs`, and fades out as the content fades in. Under
 * reduced motion (`motion-reduce:`) nothing pulses or fades. A list keeps its skeleton cards.
 */
@Component({
  selector: 'ht-preloader',
  imports: [MotionDuration],
  templateUrl: './preloader.html',
  providers: [PreloaderPhaseService],
  host: { class: 'relative block', '[class.min-h-80]': '!isIdle()' },
})
export class Preloader {
  /** True while the page reads the data it shows. */
  readonly loading = input.required<boolean>();
  /** What a screen reader hears while it shows; the page may say what is being built. */
  readonly label = input<string>(PRELOADER_TEXT.label);

  private readonly phases = inject(PreloaderPhaseService);

  protected readonly config = PRELOADER_CONFIG;
  protected readonly isIdle = computed(() => this.phases.phase() === PreloaderPhase.Idle);
  protected readonly isLeaving = computed(() => this.phases.phase() === PreloaderPhase.Leaving);
  protected readonly isLoaderShown = computed(
    () => this.phases.phase() === PreloaderPhase.Showing || this.isLeaving()
  );
  protected readonly isContentShown = computed(() => this.isIdle() || this.isLeaving());

  constructor() {
    effect(() => {
      const loading = this.loading();
      untracked(() => this.phases.setLoading(loading));
    });
  }
}
