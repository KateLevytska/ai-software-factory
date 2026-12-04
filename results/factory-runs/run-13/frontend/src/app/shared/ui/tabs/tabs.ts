import { Component, computed, input, model } from '@angular/core';
import type { TabItem } from '@shared/models/tab-item.model';
import { findTabAfterKey } from '@shared/utils/find-tab-after-key.util';
import { TABS_PARTS } from './tabs.constants';

let nextTabsId = 0;

/**
 * The design system's tabs (`ht-tabs`): a tab list and the chosen tab's panel, which is the content.
 * The page owns the choice (`value`, the id of a tab) and shows the panel's content; the tab list
 * is a WAI-ARIA tablist: the chosen tab is `aria-selected` and the only one in the tab order, the
 * arrows, Home and End move the choice (and the focus) along the tabs.
 */
@Component({
  selector: 'ht-tabs',
  templateUrl: './tabs.html',
  host: { class: 'contents' },
})
export class Tabs {
  /** The tabs in order. */
  readonly tabs = input.required<readonly TabItem[]>();
  /** The id of the chosen tab. */
  readonly value = model.required<string>();
  /** What the tab list is for, as a screen reader names it («Мої бронювання»). */
  readonly label = input.required<string>();

  protected readonly parts = TABS_PARTS;
  protected readonly panelId = `ht-tabs-${nextTabsId++}-panel`;
  protected readonly views = computed(() =>
    this.tabs().map(tab => ({
      ...tab,
      domId: `${this.panelId}-tab-${tab.id}`,
      selected: tab.id === this.value(),
    }))
  );
  protected readonly chosenDomId = computed(
    () => this.views().find(view => view.selected)?.domId ?? null
  );

  /** Moves the choice by the key and the focus with it; any other key is left to the browser. */
  protected onKeydown(event: KeyboardEvent, list: HTMLElement): void {
    const tabs = this.tabs();
    const current = tabs.findIndex(tab => tab.id === this.value());
    const next = findTabAfterKey(event.key, current, tabs.length);
    if (next === null) return;
    event.preventDefault();
    this.value.set(tabs[next].id);
    list.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  }
}
