// The admins' staff accounts (BKG-STAFF-001).
import { Type, type Static } from '@sinclair/typebox';
import { Role, UserStatus } from '../../core/security.ts';
import { allowNull, Email, OptionalText, Uuid } from '../../core/validation.ts';

export const StaffMember = Type.Object({
  id: Type.String(),
  firstName: OptionalText,
  lastName: OptionalText,
  email: Type.String(),
  role: Type.Enum(Role),
  hotelId: OptionalText,
  hotelName: OptionalText,
  addedAt: Type.String({ format: 'date-time' }),
  status: Type.Enum(UserStatus),
  lastSignInAt: allowNull(Type.String({ format: 'date-time' })),
});
export type StaffMember = Static<typeof StaffMember>;

export const StaffList = Type.Object({ items: Type.Array(StaffMember) });

export const StaffQuery = Type.Object(
  { archived: Type.Boolean({ default: false }) },
  { additionalProperties: false }
);
export type StaffQuery = Static<typeof StaffQuery>;

export const StaffInput = Type.Object({
  email: Email,
  /** A receptionist or an admin: never a customer. */
  role: Type.Enum(Role),
  /** A receptionist's hotel; an admin has none. */
  hotelId: Type.Optional(allowNull(Uuid)),
});
export type StaffInput = Static<typeof StaffInput>;

export const StaffIds = Type.Object({
  ids: Type.Array(Uuid, { minItems: 1, uniqueItems: true }),
});
export type StaffIds = Static<typeof StaffIds>;
