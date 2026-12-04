import { Component, input, output } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { Button } from '@shared/ui/button/button';

/**
 * «Не отримали лист?» and the text button «Повторити» (`ht-code-resend`): asks for a new code, after
 * which the earlier one stops working. It only says so; the page makes the request.
 */
@Component({
  selector: 'ht-code-resend',
  imports: [Button],
  templateUrl: './code-resend.html',
  host: { class: 'contents' },
})
export class CodeResend {
  /** A new code is being sent: the button is busy and sends nothing twice. */
  readonly busy = input(false);
  readonly resendRequested = output<void>();

  protected readonly text = CODE_STEP_TEXT;
  protected readonly textVariant = ButtonVariant.Text;
}
