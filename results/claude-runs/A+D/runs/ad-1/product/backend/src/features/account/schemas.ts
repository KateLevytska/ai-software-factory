// Requests and answers of the account operations: sign-in, registration, codes, the own profile.
import { Type, type Static } from '@sinclair/typebox';
import { Role, UserStatus } from '../../core/security.ts';
import {
  allowNull,
  Code,
  Email,
  OptionalText,
  Password,
  PasswordAttempt,
  PersonName,
  Phone,
} from '../../core/validation.ts';

export const HotelRef = Type.Object({ id: Type.String(), name: Type.String() });

export type HotelRef = Static<typeof HotelRef>;

export const Me = Type.Object({
  id: Type.String(),
  email: Type.String(),
  emailConfirmed: Type.Boolean(),
  firstName: OptionalText,
  lastName: OptionalText,
  phone: OptionalText,
  role: Type.Enum(Role),
  status: Type.Enum(UserStatus),
  photoUrl: OptionalText,
  /** The hotels a receptionist works at (BKG-DESK-001); empty for other roles. */
  hotels: Type.Array(HotelRef),
});
export type Me = Static<typeof Me>;

export const Session = Type.Object({
  accessToken: Type.String(),
  refreshToken: Type.String(),
  /** Seconds until the access token expires (DEF-SEC-03). */
  expiresIn: Type.Integer(),
  user: Me,
});
export type Session = Static<typeof Session>;

export const SignInInput = Type.Object({ email: Email, password: PasswordAttempt });
export type SignInInput = Static<typeof SignInInput>;

export const RegisterInput = Type.Object({
  firstName: PersonName,
  lastName: PersonName,
  email: Email,
  password: Password,
  confirmPassword: PasswordAttempt,
});
export type RegisterInput = Static<typeof RegisterInput>;

export const RefreshInput = Type.Object({ refreshToken: Type.String({ minLength: 1 }) });
export type RefreshInput = Static<typeof RefreshInput>;

export const EmailInput = Type.Object({ email: Email });
export type EmailInput = Static<typeof EmailInput>;

export const CodeInput = Type.Object({ code: Code });
export type CodeInput = Static<typeof CodeInput>;

export const PasswordResetInput = Type.Object({
  email: Email,
  code: Code,
  password: Password,
  confirmPassword: PasswordAttempt,
});
export type PasswordResetInput = Static<typeof PasswordResetInput>;

export const InvitationInput = Type.Object({
  email: Email,
  code: Code,
  firstName: PersonName,
  lastName: PersonName,
  password: Password,
  confirmPassword: PasswordAttempt,
});
export type InvitationInput = Static<typeof InvitationInput>;

export const ProfileInput = Type.Object({
  firstName: PersonName,
  lastName: PersonName,
  phone: allowNull(Phone),
});
export type ProfileInput = Static<typeof ProfileInput>;

export const PasswordChangeInput = Type.Object({
  currentPassword: PasswordAttempt,
  password: Password,
  confirmPassword: PasswordAttempt,
});
export type PasswordChangeInput = Static<typeof PasswordChangeInput>;
