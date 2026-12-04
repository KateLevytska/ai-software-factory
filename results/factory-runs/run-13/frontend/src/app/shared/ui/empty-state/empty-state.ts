import { Component } from '@angular/core';
import { Icon } from '@shared/ui/icon/icon';

/**
 * The design system's empty state (`ht-empty-state`): what a list shows when nothing was found — an
 * icon, a heading (slot `title`), what to change (the content) and an optional action (slot
 * `action`). The host has no box of its own, so the `<section>` is the root.
 */
@Component({
  selector: 'ht-empty-state',
  imports: [Icon],
  templateUrl: './empty-state.html',
  host: { class: 'contents' },
})
export class EmptyState {}
