import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { FieldTree } from '@angular/forms/signals';

/**
 * The error of a field, shown once the person has left the field or tried to send the form.
 * Its id is what the field points to with aria-describedby.
 */
@Component({
  selector: 'ht-field-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (message(); as text) {
      <p class="yc-error" [id]="errorId()" role="alert">{{ text }}</p>
    }
  `,
})
export class FieldError {
  readonly field = input.required<FieldTree<unknown>>();
  readonly errorId = input.required<string>();

  protected readonly message = computed(() => {
    const state = this.field()();
    if (!state.touched() || !state.invalid()) return null;
    return state.errors()[0]?.message ?? 'Перевірте це поле';
  });
}

/** Whether a field should look invalid: for aria-invalid. */
export function showsError(field: FieldTree<unknown>): boolean {
  const state = field();
  return state.touched() && state.invalid();
}
