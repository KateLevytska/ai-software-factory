import { Component, output } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { BaseCodeForm } from '@shared/ui/base-code-form/base-code-form';
import { Button } from '@shared/ui/button/button';
import { CodeStep } from '@shared/ui/code-step/code-step';
import { Dialog } from '@shared/ui/dialog/dialog';
import { NoticeAlert } from '@shared/ui/notice-alert/notice-alert';
import { EMAIL_CHANGE_CODE_FORM_TEXT } from '../../models/email-change-code-form.constants';

/**
 * The code step of the change of e-mail (`profile.html` #dialog-email-code, UC-12, DEF-ACC-09): the
 * code sent to the new e-mail, which the hint names, «Змінити» — enabled only while the code has its
 * digits, busy while it is checked (DEF-FLD-10) — in the dialog's footer, and «Повторити» for a new
 * code. A code the server refused (wrong or expired) is marked at the code (FE-ERR-03). The page
 * makes the requests and closes it; closing changes nothing (FE-SPLIT-04).
 */
@Component({
  selector: 'ht-email-change-code-form',
  imports: [Button, CodeStep, Dialog, FormField, NoticeAlert],
  templateUrl: './email-change-code-form.html',
  host: { class: 'contents' },
})
export class EmailChangeCodeForm extends BaseCodeForm {
  /** The dialog was closed with ×, Escape, a click outside or «Скасувати». */
  readonly closed = output<void>();

  protected readonly text = EMAIL_CHANGE_CODE_FORM_TEXT;
  protected readonly secondary = ButtonVariant.Secondary;
}
