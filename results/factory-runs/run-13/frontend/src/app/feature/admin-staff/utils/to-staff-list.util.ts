import type { StaffMember, StaffPage } from '@shared/api/generated/api-models';
import { formatFullName } from '@shared/utils/format-full-name.util';
import { STAFF_STATUS_WORDS } from '@shared/models/staff-table.constants';
import { ADMIN_STAFF_CONFIG } from '../admin-staff.config';
import {
  ADMIN_STAFF_TEXT,
  STAFF_ROLE_WORDS,
  STAFF_STATUS_BADGES,
} from '../models/admin-staff.constants';
import type { StaffListViewModel, StaffRowViewModel } from '../models/staff.model';
import { formatStaffDate } from './format-staff-date.util';

function toStaffRow(member: StaffMember, locale: string, selfId: string | null): StaffRowViewModel {
  const hasName = member.firstName !== null && member.lastName !== null;
  const name = hasName
    ? formatFullName({ firstName: member.firstName ?? '', lastName: member.lastName ?? '' })
    : '';
  return {
    id: member.id,
    name: hasName ? name : ADMIN_STAFF_TEXT.noName,
    hasName,
    isSelf: member.id === selfId,
    email: member.email,
    role: member.role,
    label: hasName ? name : member.email,
    roleText: STAFF_ROLE_WORDS[member.role],
    hotelText:
      member.hotels.length === 0
        ? ADMIN_STAFF_TEXT.noValue
        : member.hotels.map(hotel => hotel.name).join(', '),
    createdText: formatStaffDate(member.createdAt, locale),
    status: member.status,
    statusText: STAFF_STATUS_WORDS[member.status],
    badge: STAFF_STATUS_BADGES[member.status],
    lastSignInText:
      member.lastSignInAt === null
        ? ADMIN_STAFF_TEXT.noValue
        : formatStaffDate(member.lastSignInAt, locale),
    hasSignedIn: member.lastSignInAt !== null,
  };
}

/** A page of the API's staff as the table shows it: the words of each cell, the signed-in admin's own row marked, and the count of pages. */
export function toStaffList(
  page: StaffPage,
  locale: string,
  selfId: string | null
): StaffListViewModel {
  return {
    items: page.items.map(member => toStaffRow(member, locale, selfId)),
    total: page.total,
    pageCount: Math.max(ADMIN_STAFF_CONFIG.minPageCount, Math.ceil(page.total / page.size)),
  };
}
