import { ROLE_LABELS } from '@core/layout/layout.constants';
import { StaffMember } from '@shared/api/generated/api-models';
import { DataRow } from '@shared/models/data-row.model';
import { formatShownDate } from '@shared/utils/format-shown-date.util';
import { ADMIN_STAFF_TEXT, STAFF_STATUS_LABELS } from '../models/admin-staff.constants';

/** The calendar day of a moment the API answers. */
const toDay = (moment: string): string => formatShownDate(moment.slice(0, moment.indexOf('T')));

/** A staff member as the table shows them: every column already in words. */
export function toStaffRow(member: StaffMember): DataRow {
  return {
    id: member.id,
    name: [member.firstName, member.lastName].filter(Boolean).join(' ') || ADMIN_STAFF_TEXT.never,
    email: member.email,
    role: ROLE_LABELS[member.role],
    hotel: member.hotelName ?? ADMIN_STAFF_TEXT.never,
    status: STAFF_STATUS_LABELS[member.status],
    addedAt: toDay(member.addedAt),
    lastSignIn: member.lastSignInAt ? toDay(member.lastSignInAt) : ADMIN_STAFF_TEXT.never,
  };
}
