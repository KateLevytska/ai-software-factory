import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { LINK_BUTTON_ROOT, LinkButtonVariant } from './link-button.constants';

/**
 * A link that looks like a button (`ht-link-button`): an `<a>`, so it navigates, with the height,
 * border, padding and states of `ht-button`. It opens a route of the app (`link`) or, for a page of
 * another site, an address in a new tab (`href`, «Мапа»). A leading icon goes in the slot `icon`
 * (`<ht-icon slot="icon" …>`), the words are the content. The host has no box of its own, so the
 * classes a screen gives `<ht-link-button class="w-full">` are added to the `<a>`.
 */
@Component({
  selector: 'ht-link-button',
  imports: [NgTemplateOutlet, RouterLink],
  templateUrl: './link-button.html',
  host: { class: 'contents' },
})
export class LinkButton {
  readonly variant = input<LinkButtonVariant>(ButtonVariant.Primary);
  /** The route the link opens, as router commands. */
  readonly link = input<readonly string[]>();
  /** The address of another site, opened in a new tab; it takes the place of `link`. */
  readonly href = input<string>();
  /** The query of the route it opens (a hotel's page with the search's stay and guests). */
  readonly queryParams = input<Params | null>(null);
  /** The accessible name of a link whose words alone do not say what it opens («Переглянути Forest Lodge»); it contains the visible words. */
  readonly ariaLabel = input<string>();
  readonly class = input('');

  protected readonly rootClass = computed(() =>
    `${LINK_BUTTON_ROOT[this.variant()]} ${this.class()}`.trim()
  );
}
