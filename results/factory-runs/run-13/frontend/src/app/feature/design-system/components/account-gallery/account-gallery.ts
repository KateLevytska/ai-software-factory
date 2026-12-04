import { Component } from '@angular/core';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { ButtonType } from '@shared/models/button-type.enum';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { Alert } from '@shared/ui/alert/alert';
import { Button } from '@shared/ui/button/button';
import { CodeResend } from '@shared/ui/code-resend/code-resend';
import { CodeStep } from '@shared/ui/code-step/code-step';
import { NameFields } from '@shared/ui/name-fields/name-fields';
import { NewPassword } from '@shared/ui/new-password/new-password';
import { PasswordStrength } from '@shared/ui/password-strength/password-strength';
import { ACCOUNT_SAMPLES } from '../../models/account-samples.constants';
import { createNamesSampleForm } from '../../utils/create-names-sample-form.util';
import { createPasswordsSampleForm } from '../../utils/create-passwords-sample-form.util';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the registration's components: `ht-code-resend`, `ht-code-step` (empty, with the
 * reason of a refused code, with a notice), `ht-name-fields` (empty, with the first name refused) and
 * `ht-new-password` (empty, a weak password, a confirmation that differs).
 */
@Component({
  selector: 'ht-account-gallery',
  imports: [
    Alert,
    Button,
    CodeResend,
    CodeStep,
    GalleryCell,
    GallerySection,
    NameFields,
    NewPassword,
    PasswordStrength,
  ],
  templateUrl: './account-gallery.html',
  host: { class: 'contents' },
})
export class AccountGallery {
  protected readonly samples = ACCOUNT_SAMPLES;
  protected readonly codeText = CODE_STEP_TEXT;
  protected readonly info = AlertVariant.Info;
  protected readonly submitType = ButtonType.Submit;
  protected readonly emptyNames = createNamesSampleForm('', '');
  protected readonly invalidNames = createNamesSampleForm(ACCOUNT_SAMPLES.firstNameInvalid, '');
  protected readonly emptyPasswords = createPasswordsSampleForm('', '');
  protected readonly weakPasswords = createPasswordsSampleForm(ACCOUNT_SAMPLES.weakPassword, '');
  protected readonly differentPasswords = createPasswordsSampleForm(
    ACCOUNT_SAMPLES.password,
    ACCOUNT_SAMPLES.otherPassword
  );

  constructor() {
    this.invalidNames().markAsTouched();
    this.weakPasswords().markAsTouched();
    this.differentPasswords().markAsTouched();
  }
}
