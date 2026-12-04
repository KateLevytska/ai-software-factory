import { Component, computed, input } from '@angular/core';
import { PageVariant } from '@shared/models/page-variant.enum';
import { Footer } from '@shared/ui/footer/footer';

/**
 * The design system's page frame (`ht-page`): the page background with the `main` filling the height
 * between the header and the footer. The default variant is the shell — the header goes in the slot
 * `header` (`<ht-app-header slot="header">`) until the design system's own header replaces it, the
 * footer is drawn here — and `bare` has neither (the sign-in pages). The page is the default slot.
 */
@Component({
  selector: 'ht-page',
  imports: [Footer],
  templateUrl: './page.html',
  host: { class: 'contents' },
})
export class Page {
  readonly variant = input(PageVariant.Default);

  protected readonly framed = computed(() => this.variant() === PageVariant.Default);
}
