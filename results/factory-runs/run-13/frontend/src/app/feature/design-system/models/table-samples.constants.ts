import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { UserRole } from '@core/auth/user-role.enum';
import { LAYOUT_TEXT, ROLE_LABELS } from '@core/layout/layout.constants';
import { DataTableCellTone } from '@shared/models/data-table-cell-tone.enum';
import { DataTableVariant } from '@shared/models/data-table-variant.enum';
import { BOOKING_TABS } from '@shared/models/booking-tabs.constants';
import type { TabItem } from '@shared/models/tab-item.model';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { StaffStatus } from '@shared/api/generated/api-models';
import { STAFF_STATUS_WORDS, STAFF_TABLE_TEXT } from '@shared/models/staff-table.constants';
import { SAMPLE_HOTEL_NAME } from './design-system.constants';

/** Texts of the tabs', the pager's and the table's samples (FE-TEXT-01), in the language of `identity.locale`. */
export const TABLE_SAMPLE_TEXT = {
  default: 'default',
  selected: 'selected',
  archive: 'archive',
  loading: 'loading',
  firstPage: 'перша сторінка',
  lastPage: 'остання сторінка',
  manyPages: 'багато сторінок',
  loadingStaff: STAFF_TABLE_TEXT.loading,
  you: STAFF_TABLE_TEXT.you,
  notSet: STAFF_TABLE_TEXT.noName,
  noHotel: STAFF_TABLE_TEXT.noValue,
  neverSignedIn: STAFF_TABLE_TEXT.noValue,
} as const;

/** The tabs of the staff page, as the template draws them (a customer's bookings are `BOOKING_TABS`). */
const STAFF_TABS: readonly TabItem[] = [
  { id: 'staff', label: LAYOUT_TEXT.adminStaff },
  { id: 'archive', label: STAFF_TABLE_TEXT.archiveTab },
];

/** Each variant of `ht-tabs`: which tab is chosen, and the name of the list. */
export const TAB_SAMPLES = [
  { name: 'default', label: 'Розділи', tabs: BOOKING_TABS, value: 'upcoming' },
  { name: 'past', label: COMMON_TEXT.myBookings, tabs: BOOKING_TABS, value: 'past' },
  { name: 'cancelled', label: COMMON_TEXT.myBookings, tabs: BOOKING_TABS, value: 'cancelled' },
  { name: 'staff', label: 'Розділи співробітників', tabs: STAFF_TABS, value: 'staff' },
  { name: 'archive', label: 'Розділи співробітників', tabs: STAFF_TABS, value: 'archive' },
] as const;

/** The pages the pager's samples show: the first page, the last and a window round the middle of many. */
export const PAGER_SAMPLES = [
  { name: TABLE_SAMPLE_TEXT.firstPage, page: 1, pageCount: 3 },
  { name: TABLE_SAMPLE_TEXT.lastPage, page: 3, pageCount: 3 },
  { name: TABLE_SAMPLE_TEXT.manyPages, page: 6, pageCount: 14 },
] as const;

/** One row of the staff table; a missing name is a person who has not signed in yet. */
export interface StaffSampleRow {
  readonly id: string;
  readonly name: string | null;
  readonly isYou?: boolean;
  readonly email: string;
  readonly role: string;
  readonly hotel: string | null;
  readonly createdAt: string;
  readonly status: string;
  readonly statusVariant: BadgeVariant;
  readonly lastSignIn: string | null;
}

const ACTIVE = {
  status: STAFF_STATUS_WORDS[StaffStatus.Active],
  statusVariant: BadgeVariant.Success,
} as const;
const RECEPTIONIST = ROLE_LABELS[UserRole.Receptionist];

/** The rows of the staff tab: an administrator (you), two receptionists and a person invited. */
export const STAFF_SAMPLE_ROWS: readonly StaffSampleRow[] = [
  {
    id: 's1',
    name: 'Олена Мельник',
    isYou: true,
    email: 'olena.melnyk@mail.com',
    role: ROLE_LABELS[UserRole.Admin],
    hotel: null,
    createdAt: '15.10.2026',
    lastSignIn: '02.12.2026',
    ...ACTIVE,
  },
  {
    id: 's2',
    name: 'Марія Коваль',
    email: 'maria@mail.com',
    role: RECEPTIONIST,
    hotel: SAMPLE_HOTEL_NAME,
    createdAt: '03.11.2026',
    lastSignIn: '01.12.2026',
    ...ACTIVE,
  },
  {
    id: 's3',
    name: 'Андрій Бойко',
    email: 'andriy@mail.com',
    role: RECEPTIONIST,
    hotel: 'City Garden',
    createdAt: '20.11.2026',
    lastSignIn: '28.11.2026',
    status: STAFF_STATUS_WORDS[StaffStatus.Blocked],
    statusVariant: BadgeVariant.Danger,
  },
  {
    id: 's4',
    name: null,
    email: 'new.staff@mail.com',
    role: RECEPTIONIST,
    hotel: SAMPLE_HOTEL_NAME,
    createdAt: '01.12.2026',
    lastSignIn: null,
    status: STAFF_STATUS_WORDS[StaffStatus.Invited],
    statusVariant: BadgeVariant.Info,
  },
];

/** The tone of the cells whose colour does not depend on the row: the badge has none, the dates are secondary. */
export const STAFF_CELL_TONES: Readonly<Record<string, DataTableCellTone>> = {
  status: DataTableCellTone.Plain,
  createdAt: DataTableCellTone.Secondary,
  lastSignIn: DataTableCellTone.Secondary,
};

/** The columns whose value may be missing, each with how its value is read from a row: a missing one is drawn secondary. */
export const STAFF_OPTIONAL_VALUES: Readonly<
  Record<string, (row: StaffSampleRow) => string | null>
> = {
  name: row => row.name,
  hotel: row => row.hotel,
};

/** The rows of the archive tab. */
const ARCHIVE_SAMPLE_ROWS: readonly StaffSampleRow[] = [
  {
    id: 'a1',
    name: 'Ігор Савчук',
    email: 'igor@mail.com',
    role: RECEPTIONIST,
    hotel: 'Sea Breeze',
    createdAt: '12.08.2026',
    lastSignIn: '30.10.2026',
    status: STAFF_STATUS_WORDS[StaffStatus.Archived],
    statusVariant: BadgeVariant.Default,
  },
  {
    id: 'a2',
    name: 'Оксана Гринь',
    email: 'oksana@mail.com',
    role: RECEPTIONIST,
    hotel: null,
    createdAt: '02.09.2026',
    lastSignIn: '15.11.2026',
    status: STAFF_STATUS_WORDS[StaffStatus.Archived],
    statusVariant: BadgeVariant.Default,
  },
];

/** Each variant of `ht-data-table` with the rows it shows and the keys of its chosen rows. */
export const TABLE_SAMPLES = [
  {
    name: TABLE_SAMPLE_TEXT.default,
    variant: DataTableVariant.Default,
    rows: STAFF_SAMPLE_ROWS,
    selected: [],
    pageCount: 3,
  },
  {
    name: TABLE_SAMPLE_TEXT.selected,
    variant: DataTableVariant.Default,
    rows: STAFF_SAMPLE_ROWS.filter(row => row.statusVariant !== BadgeVariant.Info),
    selected: ['s2', 's3'],
    pageCount: 3,
  },
  {
    name: TABLE_SAMPLE_TEXT.archive,
    variant: DataTableVariant.Archive,
    rows: ARCHIVE_SAMPLE_ROWS,
    selected: [],
    pageCount: 3,
  },
  {
    name: TABLE_SAMPLE_TEXT.loading,
    variant: DataTableVariant.Loading,
    rows: [],
    selected: [],
    pageCount: 1,
  },
] as const;
