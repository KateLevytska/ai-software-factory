import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';
import { showsError } from './field-error';
import { Icon } from './icon';

/** A password field with a button that shows or hides what was typed. */
@Component({
  selector: 'ht-password-input',
  imports: [FormField, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative">
      <input
        class="yc-input pr-11"
        [id]="inputId()"
        [type]="shown() ? 'text' : 'password'"
        [formField]="field()"
        [placeholder]="placeholder()"
        [attr.aria-label]="placeholder()"
        [attr.aria-invalid]="invalid()"
        [attr.aria-describedby]="inputId() + '-error'"
        [attr.autocomplete]="autocomplete()"
      />
      <button
        type="button"
        class="text-muted hover:text-ink absolute top-0 right-0 flex h-full w-11 items-center justify-center"
        [attr.aria-label]="shown() ? 'Сховати пароль' : 'Показати пароль'"
        [attr.aria-pressed]="shown()"
        (click)="shown.set(!shown())"
      >
        <ht-icon [name]="shown() ? 'eye-slash' : 'eye'" size="1.1rem" />
      </button>
    </div>
  `,
})
export class PasswordInput {
  readonly field = input.required<FieldTree<string>>();
  readonly inputId = input.required<string>();
  readonly placeholder = input('Пароль');
  readonly autocomplete = input<'current-password' | 'new-password'>('current-password');
  protected readonly shown = signal(false);
  protected invalid(): boolean {
    return showsError(this.field());
  }
}
