import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, input, output, viewChild } from '@angular/core';
import { Popover as PrimePopover } from 'primeng/popover';
import { findTriggerElement } from '@shared/utils/find-trigger-element.util';
import { POPOVER_FOCUSABLE_CONTROL, POPOVER_PT } from './popover.constants';

let nextPopoverId = 0;

/**
 * The design system's popover (`ht-popover`, PrimeNG `p-popover`): a small panel over the page under
 * its trigger, whose content is the screen's (the price filter's two fields). The screen opens it
 * with `toggle` from the trigger's press. It closes on Escape and, while the field in it is right, on
 * a click outside; while a field in it has an error (`invalid`) a click outside leaves it open until
 * the error is fixed, so the wrong value is not left behind unseen. Escape stays the way out.
 * The panel lies at the end of the page, so Tab from the trigger would lead past it: opened by a
 * press, the focus moves into it (its first control, else the panel itself) and, when it closes,
 * goes back to the trigger — unless the person has already moved it to another control. A panel
 * shown with `show` (without a press) leaves the focus where it is.
 */
@Component({
  selector: 'ht-popover',
  imports: [PrimePopover],
  templateUrl: './popover.html',
  host: { class: 'contents' },
})
export class Popover {
  /** A field in the panel has an error: the panel stays open until it is fixed. */
  readonly invalid = input(false);
  /** The accessible name of the panel. */
  readonly ariaLabel = input<string>();
  readonly shown = output<void>();
  readonly hidden = output<void>();

  private readonly panelId = `ht-popover-${nextPopoverId++}`;
  private readonly document = inject(DOCUMENT);
  /** The element the panel opened under: where the focus goes back to. */
  private trigger: HTMLElement | null = null;
  /** The panel was opened by a press: the focus goes into it once it shows. */
  private focusOnShow = false;
  /** The template's parts; the panel has an id to be found by and can take the focus itself when it holds no control. */
  protected readonly pt = {
    ...POPOVER_PT,
    root: { ...POPOVER_PT.root, id: this.panelId, tabindex: '-1' },
  };
  protected readonly dismissable = computed(() => !this.invalid());
  private readonly popover = viewChild.required(PrimePopover);

  /** Opens the panel under the button the event came from, or closes it when it is open. */
  toggle(event: Event): void {
    const trigger = findTriggerElement(event);
    this.trigger = trigger instanceof HTMLElement ? trigger : null;
    this.focusOnShow = true;
    this.popover().toggle(event, trigger);
  }

  /** Opens the panel under `target` (a panel shown without a press, the gallery's sample). */
  show(target: HTMLElement): void {
    this.trigger = target;
    this.focusOnShow = false;
    this.popover().show(null, target);
  }

  hide(): void {
    this.popover().hide();
  }

  protected markShown(): void {
    this.shown.emit();
    if (!this.focusOnShow) return;
    this.focusOnShow = false;
    const panel = this.document.getElementById(this.panelId);
    (panel?.querySelector<HTMLElement>(POPOVER_FOCUSABLE_CONTROL) ?? panel)?.focus({
      preventScroll: true,
    });
  }

  protected markHidden(): void {
    this.hidden.emit();
    this.focusOnShow = false;
    // The library says «hidden» just before it removes the panel, so the focus may still be inside it.
    const active = this.document.activeElement;
    const inPanel = !!active && !!this.document.getElementById(this.panelId)?.contains(active);
    const focusLost = !active || active === this.document.body || inPanel;
    if (focusLost && this.trigger?.isConnected) this.trigger.focus({ preventScroll: true });
    this.trigger = null;
  }
}
