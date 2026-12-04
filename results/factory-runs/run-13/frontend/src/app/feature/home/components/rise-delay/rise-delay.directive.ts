import { Directive, input } from '@angular/core';

/**
 * Delays an element's rise animation by its own number of milliseconds, `<span [htRiseDelay]="120">`:
 * each letter of the banner's heading starts a little after the one before. A delay that depends on
 * the letter is not one of the theme's classes.
 */
@Directive({
  selector: '[htRiseDelay]',
  host: { '[style.animation-delay.ms]': 'htRiseDelay()' },
})
export class RiseDelayDirective {
  /** The wait before the element rises, in milliseconds. */
  readonly htRiseDelay = input.required<number>();
}
