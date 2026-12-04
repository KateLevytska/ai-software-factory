import { PRODUCT_CONFIG } from '@core/config/product.config';
import { PasswordRequirement } from '@shared/models/password-requirement.enum';
import { PasswordStrength } from '@shared/models/password-strength.enum';

/** Texts of the password field (FE-TEXT-01); translate them to the product's language. */
export const PASSWORD_FIELD_TEXT = {
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  requirementsLabel: 'The password needs',
  met: 'done',
  unmet: 'missing',
  strengthLabel: 'Password strength',
  requirements: {
    [PasswordRequirement.Uppercase]: 'At least one uppercase letter required',
    [PasswordRequirement.Lowercase]: 'At least one lowercase letter required',
    [PasswordRequirement.Digit]: 'At least one number required',
    [PasswordRequirement.Special]: 'At least one special character required',
    [PasswordRequirement.Length]: `Password must be ${PRODUCT_CONFIG.accounts.password.minLength}-${PRODUCT_CONFIG.accounts.password.maxLength} characters long`,
  },
  match: 'Confirm password must match new password',
  strength: {
    [PasswordStrength.Weak]: 'Weak',
    [PasswordStrength.Medium]: 'Medium',
    [PasswordStrength.Strong]: 'Strong',
  },
} as const;

