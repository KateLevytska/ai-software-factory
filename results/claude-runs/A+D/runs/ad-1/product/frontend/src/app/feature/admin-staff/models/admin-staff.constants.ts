import { HttpStatusCode } from '@angular/common/http';
import { UserRole } from '@core/auth/user-role.enum';
import { RuleId } from '@core/config/rule-id.enum';
import { FailureTexts } from '@core/errors/failure-texts.model';
import { ROLE_LABELS } from '@core/layout/layout.constants';
import { UserStatus } from '@shared/api/generated/api-models';
import { DataTableTexts } from '@shared/models/data-table-texts.model';
import { COMMON_TEXT, FIELD_TEXT } from '@shared/models/field-texts.constants';
import { TabOption } from '@shared/models/tab-option.model';
import { STAY_CHANGE_TEXT } from '@shared/ui/stay-change-dialog/stay-change-dialog.constants';
import { StaffAction } from './staff-action.enum';
import { StaffTab } from './staff-tab.enum';

const ROLE_WORD = 'Роль';

/** User-facing text of the staff page (FE-TEXT-01). */
export const ADMIN_STAFF_TEXT = {
  title: COMMON_TEXT.staff,
  lead: 'Запрошуйте адміністраторів рецепції й адміністраторів, блокуйте й архівуйте їхні облікові записи.',
  add: COMMON_TEXT.add,
  tabs: 'Персонал і архів',
  loading: 'Завантажуємо персонал',
  failed: 'Не вдалося завантажити персонал.',
  retry: COMMON_TEXT.retry,
  back: COMMON_TEXT.back,
  never: '—',
} as const;

export const STAFF_TABS: readonly TabOption[] = [
  { value: StaffTab.Staff, label: COMMON_TEXT.staff },
  { value: StaffTab.Archive, label: 'Архів' },
];

/** A staff account's state in words. */
export const STAFF_STATUS_LABELS: Readonly<Record<UserStatus, string>> = {
  [UserStatus.Invited]: 'Запрошено',
  [UserStatus.Active]: 'Активний',
  [UserStatus.Blocked]: 'Заблоковано',
  [UserStatus.Archived]: 'В архіві',
};

/** The roles an admin gives: a receptionist or an admin, never a customer. */
export const STAFF_ROLE_CHOICES = [UserRole.Receptionist, UserRole.Admin].map(role => ({
  label: ROLE_LABELS[role],
  value: role,
}));

export const STAFF_COLUMNS = [
  { field: 'name', header: 'Ім’я' },
  { field: 'email', header: FIELD_TEXT.email },
  { field: 'role', header: ROLE_WORD },
  { field: 'hotel', header: STAY_CHANGE_TEXT.hotel },
  { field: 'status', header: COMMON_TEXT.state },
  { field: 'addedAt', header: 'Додано' },
  { field: 'lastSignIn', header: 'Останній вхід' },
] as const;

export const STAFF_TABLE_TEXT: DataTableTexts = {
  search: 'Пошук за іменем, e-mail чи готелем',
  statusFilter: COMMON_TEXT.state,
  selected: (selected, total) => `Вибрано ${selected} з ${total}`,
  clearSelection: 'Зняти вибір',
  empty: 'Нікого не знайдено.',
  downloadCsv: COMMON_TEXT.downloadCsv,
};

/** Each action's word, what it asks naming the e-mails (DEF-UI-14) and what it answers. */
export const STAFF_ACTION_TEXT: Readonly<
  Record<StaffAction, { label: string; header: string; done: string; danger: boolean }>
> = {
  [StaffAction.Block]: {
    label: 'Заблокувати',
    header: 'Заблокувати облікові записи?',
    done: 'Облікові записи заблоковано.',
    danger: true,
  },
  [StaffAction.Unblock]: {
    label: 'Розблокувати',
    header: 'Розблокувати облікові записи?',
    done: 'Облікові записи розблоковано.',
    danger: false,
  },
  [StaffAction.Archive]: {
    label: 'Архівувати',
    header: 'Перенести в архів?',
    done: 'Облікові записи перенесено в архів.',
    danger: true,
  },
};

export const STAFF_CONFIRM_TEXT = {
  message: (emails: string) => `Це стосується: ${emails}.`,
  reject: COMMON_TEXT.cancel,
} as const;

export const STAFF_FAILURES: FailureTexts = {
  fallback: 'Не вдалося змінити облікові записи. Оновіть сторінку й спробуйте ще раз.',
  byRule: {
    [RuleId.BkgStaff001]:
      'Цього не можна зробити: серед вибраних є ваш власний запис, останній активний адміністратор чи запис з архіву.',
  },
  byStatus: {
    [HttpStatusCode.Conflict]:
      'Цього не можна зробити: серед вибраних є ваш власний запис, останній активний адміністратор чи запис з архіву.',
  },
};

/** The new staff member's dialog (BKG-STAFF-001). */
export const ADD_STAFF_TEXT = {
  title: 'Новий працівник',
  hint: 'Ми надішлемо на e-mail код запрошення; людина відкриє «Запрошення», введе код і задасть пароль.',
  email: FIELD_TEXT.email,
  role: ROLE_WORD,
  hotel: STAY_CHANGE_TEXT.hotel,
  chooseHotel: STAY_CHANGE_TEXT.chooseHotel,
  save: 'Запросити',
  close: COMMON_TEXT.back,
  invited: 'Запрошення надіслано.',
  failures: {
    fallback: 'Не вдалося запросити. Спробуйте ще раз.',
    byStatus: { [HttpStatusCode.Conflict]: 'Обліковий запис із цим e-mail уже є.' },
  } as FailureTexts,
} as const;
