import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, computed, inject, input, model } from '@angular/core';
import { Dialog as PrimeDialog } from 'primeng/dialog';
import { DialogVariant } from '@shared/models/dialog-variant.enum';
import { ModalHoldService } from '@shared/services/modal-hold-service/modal-hold-service';
import { Icon } from '@shared/ui/icon/icon';
import { DIALOG_PARTS, DIALOG_TEXT, IN_FLOW_DIALOG_MASK_STYLE } from './dialog.constants';

const ESCAPE_KEY = 'Escape';

/**
 * The design system's dialog (`ht-dialog`, PrimeNG `p-dialog`) on its mask, lying on canvas: the
 * heading (slot `title`, an `h2` that names the dialog), the content and the footer's buttons (slot
 * `footer`; on phones the first goes last). It closes on ×, Escape and a click outside, which set
 * `open` to false. While it is open the focus is inside it (the library's trap, the first control
 * focused as it opens) and goes back to what had it when it closes; the page under it stays where it
 * was (the library's `blockScroll`). The library's own maximise button is not shown.
 */
@Component({
  selector: 'ht-dialog',
  imports: [PrimeDialog, Icon],
  templateUrl: './dialog.html',
  providers: [ModalHoldService],
  host: { class: 'contents' },
})
export class Dialog {
  readonly open = model(false);
  readonly variant = input(DialogVariant.Default);
  /** Shown where it is, not over the page: the gallery draws every variant at once. */
  readonly inFlow = input(false);
  /** Off while an action runs: × (hidden), Escape and a click outside then leave it open. */
  readonly dismissable = input(true);

  protected readonly text = DIALOG_TEXT;
  protected readonly maskStyle = computed(() =>
    this.inFlow() ? IN_FLOW_DIALOG_MASK_STYLE : undefined
  );
  protected readonly parts = computed(() => {
    const parts = DIALOG_PARTS[this.variant()];
    return {
      mask: { class: parts.mask },
      root: { class: parts.root },
      header: { class: parts.header },
      pcCloseButton: { root: { class: parts.closeButton } },
      content: { class: parts.content },
      footer: { class: parts.footer },
    };
  });
  protected readonly titleClass = computed(() => DIALOG_PARTS[this.variant()].title);

  private readonly modalHold = inject(ModalHoldService);
  private readonly document = inject(DOCUMENT);

  constructor() {
    this.modalHold.lockWhile(() => this.open() && !this.inFlow());
    // The library binds its Escape listener once, as the dialog shows: a dialog that becomes
    // non-dismissable afterwards (its action runs) would still close, so Escape is stopped first.
    const keepOpen = (event: KeyboardEvent): void => {
      if (event.key === ESCAPE_KEY && this.open() && !this.dismissable())
        event.stopImmediatePropagation();
    };
    this.document.addEventListener('keydown', keepOpen, true);
    inject(DestroyRef).onDestroy(() =>
      this.document.removeEventListener('keydown', keepOpen, true)
    );
  }
}
