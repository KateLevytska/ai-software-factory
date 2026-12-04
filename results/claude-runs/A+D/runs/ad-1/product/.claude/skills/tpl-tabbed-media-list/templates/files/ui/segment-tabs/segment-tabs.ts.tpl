import { Component, ElementRef, input, model, viewChildren } from '@angular/core';
import { TabOption } from '@shared/models/tab-option.model';
import { TabTone } from '@shared/models/tab-tone.enum';

/**
 * Tabs that filter one list (pattern account-profile: upcoming, past, cancelled): a tablist whose
 * selected tab is `selected`; arrow keys move between tabs. A pill switch on phones, an underlined
 * row from md.
 */
@Component({
  selector: '__prefix__-segment-tabs',
  templateUrl: './segment-tabs.html',
})
export class SegmentTabs {
  readonly tabs = input.required<readonly TabOption[]>();
  readonly selected = model.required<string>();
  /** Names the tablist for screen readers. */
  readonly label = input.required<string>();

  protected readonly tone = TabTone;
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>('tab');

  protected select(value: string): void {
    this.selected.set(value);
  }

  /** Left and right arrows select the previous or next tab, wrapping around, and focus it. */
  protected move(step: number): void {
    const tabs = this.tabs();
    const index = tabs.findIndex(tab => tab.value === this.selected());
    const nextIndex = (index + step + tabs.length) % tabs.length;
    const next = tabs[nextIndex];
    if (!next) return;
    this.selected.set(next.value);
    this.buttons()[nextIndex]?.nativeElement.focus();
  }
}
