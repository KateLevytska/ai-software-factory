import { Directive, input } from '@angular/core';

/**
 * Gives an element's animation and transition this many milliseconds, so a duration that code also
 * waits for (the preloader's fade, its pulse) is written once, in a `*.config.ts`.
 */
@Directive({
  selector: '[__prefix__MotionDuration]',
  host: {
    '[style.animation-duration.ms]': '__prefix__MotionDuration()',
    '[style.transition-duration.ms]': '__prefix__MotionDuration()',
  },
})
export class MotionDuration {
  readonly __prefix__MotionDuration = input.required<number>();
}
