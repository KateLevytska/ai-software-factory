import { Component } from '@angular/core';
import { ROOMS_SECTION_TEXT } from './rooms-section.constants';

/**
 * «Доступні номери» (`ht-rooms-section`): the heading, the search of rooms (slot `search`, an
 * `ht-search-panel` `rooms`) and what it found (the content: the count and the cards, or a state).
 * The host has no box of its own, so the `<section>` is the root.
 */
@Component({
  selector: 'ht-rooms-section',
  templateUrl: './rooms-section.html',
  host: { class: 'contents' },
})
export class RoomsSection {
  protected readonly text = ROOMS_SECTION_TEXT;
}
