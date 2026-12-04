import { Component } from '@angular/core';

/**
 * The rooms found (`ht-room-list`), one under another (the room card is a row). Its children are
 * `<li>`s, each holding an `ht-room-card` or an `ht-skeleton-card` `room`. The host has no box of
 * its own, so the template's `<ul>` is the root.
 */
@Component({
  selector: 'ht-room-list',
  templateUrl: './room-list.html',
  host: { class: 'contents' },
})
export class RoomList {}
