import { DOCUMENT } from '@angular/common';
import { DestroyRef, Service, effect, inject, untracked } from '@angular/core';

/**
 * What a modal does for the focus, for one modal (a dialog): when it closes the focus goes back to
 * what had it as it opened. A component lists it in its own `providers`, so each modal remembers
 * its own opener; it lets go when the component is destroyed. The page under the modal is kept
 * still by the library's `blockScroll`.
 */
@Service()
export class ModalHoldService {
  private readonly document = inject(DOCUMENT);
  /** What had the focus when the modal opened: the control that opened it. */
  private opener: HTMLElement | null = null;
  private holding = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.releasePage());
  }

  /**
   * Holds the page for as long as `isHeld` is true (open and over the page). Called once, in the
   * constructor of the modal's component: the page is held before the modal renders, so a scroll it
   * causes is undone from the start.
   */
  lockWhile(isHeld: () => boolean): void {
    effect(() => {
      const held = isHeld();
      untracked(() => (held ? this.lockPage() : this.releasePage()));
    });
  }

  /** The modal opens: the focus is remembered, once. */
  private lockPage(): void {
    if (this.holding) return;
    const active = this.document.activeElement;
    this.opener = active instanceof HTMLElement ? active : null;
    this.holding = true;
  }

  /** The modal closes: the focus is back where it was. */
  private releasePage(): void {
    if (!this.holding) return;
    this.holding = false;
    if (this.opener?.isConnected) this.opener.focus({ preventScroll: true });
    this.opener = null;
  }
}
