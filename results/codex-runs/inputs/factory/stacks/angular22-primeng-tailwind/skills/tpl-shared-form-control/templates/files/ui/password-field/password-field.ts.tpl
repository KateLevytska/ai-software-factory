import { Component, computed, input, signal } from '@angular/core';
import { ValidationError } from '@angular/forms/signals';
import { InputPassword } from 'primeng/inputpassword';
import { InputText } from 'primeng/inputtext';
import { CredentialErrorKind } from '@shared/models/credential-error-kind.enum';
import { PasswordStrength } from '@shared/models/password-strength.enum';
import { listPasswordLines } from '@shared/utils/list-password-lines.util';
import { findPasswordStrength } from '@shared/utils/find-password-strength.util';
import { calculatePasswordScore } from '@shared/utils/calculate-password-score.util';
import { BaseTextControl } from '../base-text-control/base-text-control';
import { FieldFrame } from '../field-frame/field-frame';
import { PASSWORD_FIELD_TEXT } from './password-field.constants';
import { Icon } from '@shared/ui/icon/icon';

/**
 * A password field for Signal Forms: masked, with a show/hide toggle once it has a value (PrimeNG
 * InputPassword, DEF-FLD-03). Where a password is set it lists the requirements (DEF-FLD-04), on
 * registration shows the strength next to the label (DEF-FLD-05), and a confirm field shows whether
 * it matches (DEF-ACC-04). Each line has a dot: neutral, green once met, red once the field is left
 * unmet. Bind it with [formField].
 */
@Component({
  selector: '__prefix__-password-field',
  imports: [Icon, InputPassword, InputText, FieldFrame],
  templateUrl: './password-field.html',
})
export class PasswordField extends BaseTextControl {
  /** A password is set here (registration, reset, change): list what it needs. */
  readonly showRequirements = input(false);
  /** Registration: show how strong the new password is. */
  readonly showStrength = input(false);
  /** The confirm field of a new password: show whether it matches (DEF-ACC-04). */
  readonly showMatch = input(false);

  protected readonly text = PASSWORD_FIELD_TEXT;
  protected readonly strengthLevel = PasswordStrength;
  protected readonly masked = signal(true);
  protected readonly strength = computed(() => findPasswordStrength(calculatePasswordScore(this.value())));
  protected readonly lines = computed(() =>
    listPasswordLines(this.value(), {
      showRequirements: this.showRequirements(),
      showMatch: this.showMatch(),
      differs: this.errors().some(error => error.kind === CredentialErrorKind.PasswordMismatch),
    })
  );

  protected toggleMask(): void {
    this.masked.update(isMasked => !isMasked);
  }

  /** The lines already show these errors in their colour; the frame does not repeat them. */
  protected override listShownErrors(): readonly ValidationError.WithOptionalFieldTree[] {
    return this.errors().filter(error => !this.isShownAsLine(error.kind));
  }

  private isShownAsLine(kind: string): boolean {
    const isRequirement = this.showRequirements() && kind === CredentialErrorKind.Pattern;
    const isMatch = this.showMatch() && kind === CredentialErrorKind.PasswordMismatch;
    return isRequirement || isMatch;
  }
}
