import { Directive, input } from '@angular/core';

/**
 * Starts an element's entrance animation (`animate-rise-in`, `animate-fade-up`) this many
 * milliseconds late: the banner's letters, lead and actions enter one after another.
 */
@Directive({
  selector: '[__prefix__EntranceDelay]',
  host: { '[style.animation-delay.ms]': '__prefix__EntranceDelay()' },
})
export class EntranceDelay {
  readonly __prefix__EntranceDelay = input.required<number>();
}
