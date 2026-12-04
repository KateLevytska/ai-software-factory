import { Component, input } from '@angular/core';

/**
 * The page's heading on a photo (pattern resource-catalog, reference-frontend page-header): the h1 and a
 * lead — the lead above the heading from md, below it on phones — in the scrim's colours (`on-scrim`).
 */
@Component({
  selector: '__prefix__-page-intro',
  template: `
    <h1 class="order-1 font-heading text-display font-semibold md:order-2">{{ heading() }}</h1>
    <p class="order-2 text-subtitle md:order-1">{{ lead() }}</p>
  `,
  host: { class: 'on-scrim flex flex-col gap-2' },
})
export class PageIntro {
  readonly heading = input.required<string>();
  readonly lead = input('');
}
