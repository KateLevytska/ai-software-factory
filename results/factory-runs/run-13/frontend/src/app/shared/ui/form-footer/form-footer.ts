import { Component, input, output } from '@angular/core';
import { ButtonType } from '@shared/models/button-type.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { IDLE_SAVE_STATUS, type FormSaveStatus } from '@shared/models/form-save-status.model';
import { Button } from '../button/button';
import { ErrorState } from '../error-state/error-state';
import { FormActions } from '../form-actions/form-actions';
import { LinkButton } from '../link-button/link-button';

/**
 * The end of a record's form (DEF-FORM-03, DEF-FLD-10): the failed-save state with «Повторити» while
 * the save failed in a way no field explains, and the one «Зберегти» beside «Назад» — enabled only
 * while the form says it may be saved, busy while the request runs, so a second press sends nothing.
 */
@Component({
  selector: 'ht-form-footer',
  imports: [Button, ErrorState, FormActions, LinkButton],
  templateUrl: './form-footer.html',
  host: { class: 'contents' },
})
export class FormFooter {
  readonly status = input<FormSaveStatus>(IDLE_SAVE_STATUS);
  /** The save is off: a field is wrong or a photo is still on its way. */
  readonly disabled = input(false);
  readonly errorTitle = input.required<string>();
  /** Where «Назад» leads: the router commands of the list. */
  readonly backLink = input.required<readonly string[]>();
  readonly retry = output();

  protected readonly text = COMMON_TEXT;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly submitType = ButtonType.Submit;
}
