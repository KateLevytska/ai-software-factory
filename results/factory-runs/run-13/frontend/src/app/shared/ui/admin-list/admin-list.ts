import { Component } from '@angular/core';

/**
 * The admin's list (`ht-admin-list`): a `ul` whose children are `<li>`s, each holding an
 * `ht-admin-row` or an `ht-skeleton-card` `row`. The host has no box of its own, so the `<ul>` is the
 * root.
 */
@Component({
  selector: 'ht-admin-list',
  templateUrl: './admin-list.html',
  host: { class: 'contents' },
})
export class AdminList {}
