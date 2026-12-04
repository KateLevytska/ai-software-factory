import { StaffRole, type StaffInvite } from '@shared/api/generated/api-models';
import { ADMIN_STAFF_CONFIG } from '../admin-staff.config';
import type { StaffInviteFormModel } from '../models/staff.model';

/**
 * The invitation the add dialog's values make: the e-mail trimmed, the role, and the hotel of a
 * receptionist only — the one hotel, or every chosen one when the product allows several (an admin has none, and a hotel chosen before the role changed is dropped).
 * `null` while the role is not one of the API's.
 */
export function toStaffInvite(
  values: StaffInviteFormModel,
  severalHotels = ADMIN_STAFF_CONFIG.severalHotels
): StaffInvite | null {
  const role = Object.values(StaffRole).find(known => known === values.role);
  if (role === undefined) return null;
  const email = values.email.trim();
  if (role !== StaffRole.Receptionist) return { email, role };
  const hotelIds = severalHotels ? values.hotelIds : [values.hotelId].filter(id => id !== '');
  return hotelIds.length > 0 ? { email, role, hotelIds } : { email, role };
}
