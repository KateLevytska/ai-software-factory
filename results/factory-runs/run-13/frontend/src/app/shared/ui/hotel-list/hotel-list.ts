import { Component } from '@angular/core';

/**
 * The cards of a list (`ht-hotel-list`): one column, two from `xl` (a card is a row from `sm`).
 * Its children are `<li>`s, each holding a card or a skeleton card. The host has no box of its own,
 * so the template's `<ul>` is the root.
 */
@Component({
  selector: 'ht-hotel-list',
  templateUrl: './hotel-list.html',
  host: { class: 'contents' },
})
export class HotelList {}
