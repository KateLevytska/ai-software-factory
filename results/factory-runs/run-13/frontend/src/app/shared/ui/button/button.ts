import { Component, computed, input } from '@angular/core';
import { Button as PrimeButton } from 'primeng/button';
import { ButtonType } from '@shared/models/button-type.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { Icon } from '@shared/ui/icon/icon';
import { BUTTON_PARTS } from './button.constants';

/**
 * The design system's button (`ht-button`, PrimeNG `p-button`): its look is its variant. The label is
 * the content (one word, DEF-UI-14), a leading icon goes in the slot `icon` (`<ht-icon slot="icon" …>`);
 * an icon button needs `ariaLabel`. While `busy` it is disabled and shows a spinner, so a second press
 * sends nothing (DEF-FLD-10). The library's own wrappers are not drawn: the template's parts are.
 */
@Component({
  selector: 'ht-button',
  imports: [PrimeButton, Icon],
  templateUrl: './button.html',
  host: { class: 'contents' },
})
export class Button {
  readonly variant = input(ButtonVariant.Primary);
  readonly type = input(ButtonType.Button);
  readonly disabled = input(false);
  /** A request of this button runs: it is disabled and its spinner replaces the icon. */
  readonly busy = input(false);
  /** The accessible name of a button with no words (the icon variant). */
  readonly ariaLabel = input<string>();
  /** A button that opens or closes something says which (`aria-expanded`); none is not a toggle. */
  readonly expanded = input<boolean | null>(null);
  /** A button that opens a menu says so (`aria-haspopup`, e.g. `menu`); none is not one. */
  readonly haspopup = input<string | null>(null);
  /**
   * The classes a screen gives `<ht-button class="w-full">`: the host has no box of its own, so they
   * are added to the `<button>` after its variant's classes (the mockups place a button this way).
   */
  readonly class = input('');

  protected readonly parts = computed(() => BUTTON_PARTS[this.variant()]);
  protected readonly isDisabled = computed(() => this.disabled() || this.busy());
  protected readonly rootParts = computed(() => ({
    class: `${this.parts().root} ${this.class()}`.trim(),
    'aria-busy': this.busy() ? 'true' : null,
    'aria-expanded': this.expanded() === null ? null : String(this.expanded()),
    'aria-haspopup': this.haspopup(),
  }));
  protected readonly isIconOnly = computed(() => this.variant() === ButtonVariant.Icon);
}
