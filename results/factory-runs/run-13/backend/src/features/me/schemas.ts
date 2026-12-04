import { Type, type Static } from '@sinclair/typebox';
import { AccountFields } from '../../core/account-schema.ts';
import {
  CodeField,
  EmailField,
  PasswordField,
  PersonNameField,
  PhoneField,
} from '../../core/formats.ts';
import { Photo } from '../../core/photo-schema.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';

/** The contract's `Profile`: what UC-12 shows of the signed-in user; no photo until one is added. */
export const Profile = Type.Object({
  ...AccountFields,
  emailConfirmed: Type.Boolean(),
  phone: Type.Union([Type.String(), Type.Null()]),
  photo: Type.Optional(Photo),
});
export type Profile = Static<typeof Profile>;

/**
 * DEF-ACC-06 and DEF-ACC-10: all three are sent; a phone of `null` removes it. The `null` is a
 * constant, not a type, so the validator never coerces an empty text into it: "" is a phone that
 * is not valid, 422 at `phone`, never a phone that is removed. It comes first: the validator
 * coerces a value to the type of a branch it tries, and `null` would reach the next one as "".
 */
const NoPhone = Type.Unsafe<null>({ const: null });

export const ProfileUpdate = Type.Object(
  {
    firstName: PersonNameField,
    lastName: PersonNameField,
    phone: Type.Union([NoPhone, PhoneField]),
  },
  { additionalProperties: false }
);
export type ProfileUpdate = Static<typeof ProfileUpdate>;

/** UC-12, DEF-ACC-09: the new e-mail (BKG-AUTH-002), asked first; the code that was mailed to it comes second. */
export const EmailChange = Type.Object({ email: EmailField }, { additionalProperties: false });
export type EmailChange = Static<typeof EmailChange>;

export const EmailChangeCode = Type.Object({ code: CodeField }, { additionalProperties: false });
export type EmailChangeCode = Static<typeof EmailChangeCode>;

/** The current password is only compared, so a password of any format is accepted as input; the new one is BKG-AUTH-003's. */
export const PasswordChange = Type.Object(
  {
    currentPassword: Type.String({
      minLength: 1,
      maxLength: PRODUCT_CONFIG.fields.longTextMaxLength,
    }),
    password: PasswordField,
  },
  { additionalProperties: false }
);
export type PasswordChange = Static<typeof PasswordChange>;
