import { StaffStatus } from '@shared/api/generated/api-models';
import { ACCOUNT_FIELD_TEXT } from './account-field.constants';
import { COMMON_TEXT } from './common-text.constants';
import type { DataTableColumn } from './data-table-column.model';
import { StaffColumn } from './staff-column.enum';

/** Words of the staff table and its tabs (FE-TEXT-01), in the language of `identity.locale`. */
export const STAFF_TABLE_TEXT = {
  role: 'Роль',
  archiveTab: 'Архів',
  loading: 'Завантаження співробітників',
  noName: 'Ще не вказано',
  noValue: '—',
  you: '(ви)',
} as const;

/** The columns of the staff table: the name, the date added and the last sign-in sort. */
export const STAFF_COLUMNS: readonly DataTableColumn[] = [
  { key: StaffColumn.Name, header: "Ім'я", sortable: true },
  { key: StaffColumn.Email, header: ACCOUNT_FIELD_TEXT.email },
  { key: StaffColumn.Role, header: STAFF_TABLE_TEXT.role },
  { key: StaffColumn.Hotel, header: COMMON_TEXT.hotel },
  { key: StaffColumn.CreatedAt, header: 'Додано', sortable: true },
  { key: StaffColumn.Status, header: 'Статус' },
  { key: StaffColumn.LastSignIn, header: 'Останній вхід', sortable: true },
];

/** The status of an account in words (BKG-STAFF-001): the badge never shows colour alone. */
export const STAFF_STATUS_WORDS: Record<StaffStatus, string> = {
  [StaffStatus.Active]: 'Активний',
  [StaffStatus.Invited]: 'Запрошений',
  [StaffStatus.Blocked]: 'Заблокований',
  [StaffStatus.Archived]: 'Архівований',
};
