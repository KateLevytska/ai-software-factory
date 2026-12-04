import { Component } from '@angular/core';

/**
 * The home page's mosaic (`ht-hotel-mosaic`): the cards of the list in a 12-column grid from `lg`
 * (5 | 7, then 7 | 5), two columns from `sm`, one on phones. Its children are `<li>`s, each holding
 * a card or a skeleton card. The host has no box of its own, so the template's `<ul>` is the root.
 */
@Component({
  selector: 'ht-hotel-mosaic',
  templateUrl: './hotel-mosaic.html',
  host: { class: 'contents' },
})
export class HotelMosaic {}
