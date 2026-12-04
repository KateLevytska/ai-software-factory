import { Component, computed, input } from '@angular/core';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { Icon } from '@shared/ui/icon/icon';
import { ALERT_PARTS } from './alert.constants';

/**
 * The design system's alert (`ht-alert`): a message over a form or a page on its own white surface —
 * an icon, a title (slot `title`) and the words (the content). The default one is announced as an
 * alert (`role="alert"`, a refusal or a failure); `info` is a status. The host has no box of its own,
 * so the `<div>` is the root.
 */
@Component({
  selector: 'ht-alert',
  imports: [Icon],
  templateUrl: './alert.html',
  host: { class: 'contents' },
})
export class Alert {
  readonly variant = input(AlertVariant.Default);

  protected readonly parts = computed(() => ALERT_PARTS[this.variant()]);
}
