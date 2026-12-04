import { Component, computed, input } from '@angular/core';
import { CardVariant } from '@shared/models/card-variant.enum';
import { CARD_ROOT } from './card.constants';

/**
 * The design system's card (`ht-card`): the canvas with a border, or `glass` over a photo. What it
 * holds is the content. The host has no box of its own, so the card is the `<section>`.
 */
@Component({
  selector: 'ht-card',
  templateUrl: './card.html',
  host: { class: 'contents' },
})
export class Card {
  readonly variant = input(CardVariant.Default);
  /** What a screen lays out on the card (`flex flex-col gap-4`): added to the `<section>`, never a look. */
  readonly class = input('');

  protected readonly rootClass = computed(() =>
    `${CARD_ROOT[this.variant()]} ${this.class()}`.trim()
  );
}
