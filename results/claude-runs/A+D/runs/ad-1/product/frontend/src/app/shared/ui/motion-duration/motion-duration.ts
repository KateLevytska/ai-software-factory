import { Directive, input } from '@angular/core';

/**
 * Gives an element's animation and transition this many milliseconds, so a duration that code also
 * waits for (the preloader's fade, its pulse) is written once, in a `*.config.ts`.
 */
@Directive({
  selector: '[htMotionDuration]',
  host: {
    '[style.animation-duration.ms]': 'htMotionDuration()',
    '[style.transition-duration.ms]': 'htMotionDuration()',
  },
})
export class MotionDuration {
  readonly htMotionDuration = input.required<number>();
}
