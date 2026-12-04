import { Component, input } from '@angular/core';
import { SELECTION_BAR_TEXT } from './selection-bar.constants';

/**
 * The design system's selection bar (`ht-selection-bar`): the bar over a table while rows are chosen —
 * how many of how many (announced as a status) and the actions the page puts in it.
 */
@Component({
  selector: 'ht-selection-bar',
  templateUrl: './selection-bar.html',
  host: { class: 'contents' },
})
export class SelectionBar {
  readonly selectedCount = input.required<number>();
  readonly totalCount = input.required<number>();

  protected readonly text = SELECTION_BAR_TEXT;
}
