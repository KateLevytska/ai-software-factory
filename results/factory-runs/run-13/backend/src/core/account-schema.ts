// The fields that name an account in the contract's SessionUser and Profile: written once.
import { Type } from '@sinclair/typebox';
import { Role } from './security.ts';

export const AccountFields = {
  id: Type.String(),
  role: Type.Enum(Role),
  firstName: Type.String(),
  lastName: Type.String(),
  email: Type.String(),
};

/** What names an account of staff: an invited person has no name until they accept (contract's StaffMember, StaffReportRow). */
export const StaffNameFields = {
  firstName: Type.Union([Type.String(), Type.Null()]),
  lastName: Type.Union([Type.String(), Type.Null()]),
  email: Type.String(),
};
