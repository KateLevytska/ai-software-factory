import { Component } from '@angular/core';

/**
 * A row of the account (`ht-account-row`): a label over a value with its state beside it (slot
 * `state`: «Email підтверджено») and the row's action (slot `action`), with a line above it.
 * The label is the slot `label`, the value the content.
 */
@Component({
  selector: 'ht-account-row',
  templateUrl: './account-row.html',
  host: { class: 'contents' },
})
export class AccountRow {}
