import { Component } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { ButtonType } from '@shared/models/button-type.enum';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { BaseCodeForm } from '@shared/ui/base-code-form/base-code-form';
import { Button } from '@shared/ui/button/button';
import { CodeStep } from '@shared/ui/code-step/code-step';
import { NoticeAlert } from '@shared/ui/notice-alert/notice-alert';

/**
 * The form of the code step (UC-4): the code of the e-mail, «Підтвердити» — enabled only while the
 * code has its digits and busy while it is checked (DEF-FLD-10) — and «Повторити» for a new code. It
 * says what the person did and leaves the requests to the page (FE-SPLIT-01): the digits go out
 * only when the code has all of them; a code the server refused is marked at the code until it
 * changes or a new code is asked for.
 */
@Component({
  selector: 'ht-email-code-form',
  imports: [Button, CodeStep, FormField, NoticeAlert],
  templateUrl: './email-code-form.html',
  host: { class: 'contents' },
})
export class EmailCodeForm extends BaseCodeForm {
  protected readonly text = CODE_STEP_TEXT;
  protected readonly submitType = ButtonType.Submit;
}
