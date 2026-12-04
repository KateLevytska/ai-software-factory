import { Component } from '@angular/core';
import { NOTIFICATION_PANEL_TEXT } from './notification-panel.constants';

/**
 * The panel the bell opens (`ht-notification-panel`): a heading, the action that reads all (slot
 * `actions`), the list or a state in its place (slot `body`) and «Більше» (slot `footer`). It scrolls
 * inside, never the page. The host has no box of its own, so the `<section>` is the root.
 */
@Component({
  selector: 'ht-notification-panel',
  templateUrl: './notification-panel.html',
  host: { class: 'contents' },
})
export class NotificationPanel {
  protected readonly text = NOTIFICATION_PANEL_TEXT;
}
