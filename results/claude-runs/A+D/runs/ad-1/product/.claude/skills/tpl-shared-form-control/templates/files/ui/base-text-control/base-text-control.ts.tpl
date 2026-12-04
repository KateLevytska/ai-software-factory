import { Directive, computed, input, model, output } from '@angular/core';
import { FormValueControl, ValidationError } from '@angular/forms/signals';
import { FieldLabels } from '@core/theme/field-labels.enum';
import { readFieldLabels } from '@core/theme/read-field-labels.util';
import { buildFieldIds } from '@shared/utils/build-field-ids.util';
import { describeField } from '@shared/utils/describe-field.util';
import { listErrorMessages } from '@shared/utils/list-error-messages.util';
import { TEXT_CONTROL_TEXT } from './base-text-control.constants';

let nextId = 0;

/**
 * What every text control of a form shares (FE-FORM-03): the Signal Forms contract — value, errors,
 * touched, disabled, required, touch — and the label, hint and autocomplete of the field. Text and
 * password fields extend it and add only their input.
 */
@Directive()
export abstract class BaseTextControl implements FormValueControl<string> {
  readonly value = model('');
  readonly label = input.required<string>();
  readonly hint = input<string>();
  readonly autocomplete = input<string>();
  readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);
  readonly touched = input(false);
  readonly disabled = input(false);
  readonly required = input(false);
  /** The product's choice of labels (DEF-DS-04): hidden ones name the field by its placeholder. */
  readonly labels = input(readFieldLabels());
  readonly touch = output<void>();

  protected readonly ids = buildFieldIds(`__prefix__-field-${nextId++}`);
  protected readonly messages = computed(() =>
    listErrorMessages(this.touched(), this.listShownErrors(), TEXT_CONTROL_TEXT.invalid)
  );
  protected readonly describedBy = computed(() =>
    describeField(this.ids, Boolean(this.hint()), this.messages().length > 0)
  );
  protected readonly isInvalid = computed(() => this.messages().length > 0);
  protected readonly placeholder = computed(() =>
    this.labels() === FieldLabels.Hidden ? this.label() : null
  );

  /** The errors listed as messages; a field that shows some errors its own way leaves them out. */
  protected listShownErrors(): readonly ValidationError.WithOptionalFieldTree[] {
    return this.errors();
  }

  protected onInput(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.value.set(event.target.value);
  }
}
