import { Component, input } from '@angular/core';

/**
 * Its content drawn in a font of the brand (DEF-DS-08): the stack of a family of the Factory's list,
 * so a font's name and the card's sample read in the font itself.
 */
@Component({
  selector: 'fc-font-sample',
  template: '<ng-content />',
  host: {
    '[style.font-family]': 'stack()',
  },
})
export class FontSample {
  /** A CSS `font-family` value: `'Lora', ui-serif, Georgia, serif`. */
  readonly stack = input.required<string>();
}
