import { Type, type Static } from '@sinclair/typebox';
import { CodeField, EmailField, PasswordField, PersonNameField } from '../../core/formats.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';

/** The e-mail is checked by BKG-AUTH-002; a password of any format is accepted as input (it is only compared). */
export const Credentials = Type.Object(
  {
    email: EmailField,
    password: Type.String({ minLength: 1, maxLength: PRODUCT_CONFIG.fields.longTextMaxLength }),
  },
  { additionalProperties: false }
);
export type Credentials = Static<typeof Credentials>;

export const RefreshRequest = Type.Object(
  {
    refreshToken: Type.String({ minLength: 1, maxLength: PRODUCT_CONFIG.fields.longTextMaxLength }),
  },
  { additionalProperties: false }
);
export type RefreshRequest = Static<typeof RefreshRequest>;

/** UC-4: who registers. A role is no property of it: an unknown property is a 422 naming it. */
export const Registration = Type.Object(
  {
    firstName: PersonNameField,
    lastName: PersonNameField,
    email: EmailField,
    password: PasswordField,
  },
  { additionalProperties: false }
);
export type Registration = Static<typeof Registration>;

export const RegistrationResult = Type.Object({ email: Type.String() });
export type RegistrationResult = Static<typeof RegistrationResult>;

export const EmailRequest = Type.Object({ email: EmailField }, { additionalProperties: false });
export type EmailRequest = Static<typeof EmailRequest>;

export const EmailCode = Type.Object(
  { email: EmailField, code: CodeField },
  { additionalProperties: false }
);
export type EmailCode = Static<typeof EmailCode>;

/** UC-6: the e-mail, the code that was mailed to it and the new password (BKG-AUTH-003). */
export const PasswordReset = Type.Object(
  { email: EmailField, code: CodeField, password: PasswordField },
  { additionalProperties: false }
);
export type PasswordReset = Static<typeof PasswordReset>;

/** UC-21: the e-mail and the code that was mailed to it, the person's name and the password they set. */
export const InvitationAcceptance = Type.Object(
  {
    email: EmailField,
    code: CodeField,
    firstName: PersonNameField,
    lastName: PersonNameField,
    password: PasswordField,
  },
  { additionalProperties: false }
);
export type InvitationAcceptance = Static<typeof InvitationAcceptance>;
