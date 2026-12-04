import { Component } from '@angular/core';
import { FieldLabels } from '@core/theme/field-labels.enum';
import { readFieldLabels } from '@core/theme/read-field-labels.util';

/** The search button past the fields' label line, level with their frames (DEF-DS-01, DEF-DS-04). */
const ACTION_LOOK = {
  [FieldLabels.Visible]: 'lg:pt-5',
  [FieldLabels.Hidden]: '',
} as const satisfies Record<FieldLabels, string>;

/**
 * The layout of a search form (pattern resource-catalog, reference-frontend book-table-form): a white
 * card with one field per row on phones; from lg the fields (projected content) share one row on
 * the photo with the search button (projected `searchAction`) at its end. It lies inside the
 * page's form, which keeps its semantics and its submit. The row aligns the fields' tops, so an
 * error under one never moves the others, and an open calendar lies over what follows (DEF-DS-05).
 */
@Component({
  selector: '__prefix__-search-panel',
  template: `
    <div class="flex flex-1 flex-col gap-3 lg:flex-row lg:items-start">
      <ng-content />
    </div>
    <div [class]="actionLook">
      <ng-content select="[searchAction]" />
    </div>
  `,
  host: {
    class:
      'panel-host on-canvas flex flex-col gap-3 rounded-card bg-canvas p-4 text-text shadow-lg lg:flex-row lg:items-start lg:bg-transparent lg:p-0 lg:shadow-none',
  },
})
export class SearchPanel {
  protected readonly actionLook = ACTION_LOOK[readFieldLabels()];
}
