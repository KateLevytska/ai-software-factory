import { Directive, input } from '@angular/core';

/**
 * Sets an element's width to a share of its parent, `<div [htPercentWidth]="60">`: the filled part of a
 * progress bar. A width that changes while the page runs is not one of the theme's classes.
 */
@Directive({
  selector: '[htPercentWidth]',
  host: { '[style.width.%]': 'htPercentWidth()' },
})
export class PercentWidthDirective {
  /** The share of the parent, 0 to 100. */
  readonly htPercentWidth = input.required<number>();
}
