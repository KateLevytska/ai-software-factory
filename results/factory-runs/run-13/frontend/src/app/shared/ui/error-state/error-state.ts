import { Component } from '@angular/core';
import { Icon } from '@shared/ui/icon/icon';

/**
 * The design system's error state (`ht-error-state`): what a page shows when a read failed — an
 * icon, a heading (slot `title`), a hint (the content) and the retry (slot `action`, an
 * `<ht-button slot="action">` of the screen). The host has no box of its own, so the `<section>` is
 * the root.
 */
@Component({
  selector: 'ht-error-state',
  imports: [Icon],
  templateUrl: './error-state.html',
  host: { class: 'contents' },
})
export class ErrorState {}
