import { Component, input } from '@angular/core';

/**
 * The toolbar over a catalog's results (pattern resource-catalog, reference-frontend dishes-list): the
 * count as an h2 read out when it changes; from lg the sort (projected `toolbarSort`) beside the
 * count and the filters (projected `toolbarFilters`) on their own row; on phones the filters'
 * button and the sort side by side under the count. It lies on the page's photo: the scrim's colours.
 */
@Component({
  selector: 'ht-results-toolbar',
  template: `
    <h2
      class="order-1 w-full font-heading text-subtitle font-semibold lg:w-auto lg:flex-1"
      aria-live="polite"
    >
      {{ heading() }}
    </h2>
    <div class="order-2 flex-1 lg:order-3 lg:w-full lg:flex-none">
      <ng-content select="[toolbarFilters]" />
    </div>
    <div class="order-3 flex-1 lg:order-2 lg:flex-none"><ng-content select="[toolbarSort]" /></div>
  `,
  host: { class: 'on-scrim flex flex-wrap items-center gap-3' },
})
export class ResultsToolbar {
  readonly heading = input.required<string>();
}
