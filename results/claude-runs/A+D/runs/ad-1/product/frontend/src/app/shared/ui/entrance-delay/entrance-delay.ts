import { Directive, input } from '@angular/core';

/**
 * Starts an element's entrance animation (`animate-rise-in`, `animate-fade-up`) this many
 * milliseconds late: the banner's letters, lead and actions enter one after another.
 */
@Directive({
  selector: '[htEntranceDelay]',
  host: { '[style.animation-delay.ms]': 'htEntranceDelay()' },
})
export class EntranceDelay {
  readonly htEntranceDelay = input.required<number>();
}
