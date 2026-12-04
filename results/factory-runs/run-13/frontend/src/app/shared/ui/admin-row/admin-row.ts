import { Component } from '@angular/core';

/**
 * The admin's row of a hotel or a room (`ht-admin-row`) on glass: the photo (slot `photo`), the name
 * (slot `title`, the row's `h2`), the place (slot `place`), the facts (`<li slot="facts">`) and the
 * actions (slot `actions`). The host has no box of its own, so the `<article>` is the root.
 */
@Component({
  selector: 'ht-admin-row',
  templateUrl: './admin-row.html',
  host: { class: 'contents' },
})
export class AdminRow {}
