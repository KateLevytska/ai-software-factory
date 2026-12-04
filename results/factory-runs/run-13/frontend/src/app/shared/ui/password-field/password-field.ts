import { Component, computed, input, signal } from '@angular/core';
import { InputText } from 'primeng/inputtext';
import { Icon } from '@shared/ui/icon/icon';
import { BaseTextControl } from '../base-text-control/base-text-control';
import { PASSWORD_FIELD_PARTS, PASSWORD_FIELD_TEXT } from './password-field.constants';

/**
 * A password field for Signal Forms (`ht-password-field`): masked, with a show/hide button once it has
 * a value (DEF-FLD-03) that never submits. Bind it with [formField]. The requirements and the strength
 * lines are separate components of the design system.
 */
@Component({
  selector: 'ht-password-field',
  imports: [InputText, Icon],
  templateUrl: './password-field.html',
  host: { class: 'contents' },
})
export class PasswordField extends BaseTextControl {
  /**
   * The classes a screen gives `<ht-password-field class="mt-3">`: the host has no box of its own, so
   * they are added to the root `<div>` after the field's own (as `ht-button` does).
   */
  readonly class = input('');

  protected readonly text = PASSWORD_FIELD_TEXT;
  protected readonly parts = PASSWORD_FIELD_PARTS;
  protected readonly rootClass = computed(() => `${this.parts.root} ${this.class()}`.trim());
  protected readonly masked = signal(true);

  protected toggleMask(): void {
    this.masked.update(isMasked => !isMasked);
  }
}
