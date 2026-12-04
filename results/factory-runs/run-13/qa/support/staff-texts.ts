import { AccountStatus } from './accounts.ts';
import { pickPluralForm } from './dates.ts';
import { PRODUCT_CONFIG } from './product.ts';
import { EMAIL_TOO_LONG, REGISTER_TEXT } from './register-texts.ts';
import { SIGN_IN_TEXT } from './sign-in-texts.ts';
import { StaffAction } from './staff-status.ts';

const PLURAL_LOCALE = PRODUCT_CONFIG.identity.locale;

/** The words of the admin's staff page `/admin/staff` (docs/design/screens/admin-staff.md → Text). */
export const STAFF_TEXT = {
  heading: 'Співробітники',
  add: 'Додати',
  staffTab: 'Співробітники',
  archiveTab: 'Архів',
  tabsName: 'Списки співробітників',
  searchLabel: "Пошук за ім'ям або e-mail",
  statusFilter: 'Усі статуси',
  noName: 'Ще не вказано',
  you: '(ви)',
  none: '—',
  selectedPrefix: 'Вибрано',
  clearSelection: 'Скасувати вибір',
  cancel: 'Скасувати',
  close: 'Закрити',
  emptyTitle: 'Нікого не знайдено',
  reset: 'Скинути',
  archiveEmptyTitle: 'Архів порожній',
  errorTitle: 'Не вдалося завантажити співробітників',
  retry: 'Повторити',
  loading: 'Завантаження',
  pagerName: 'Сторінки',
  pagerNext: 'Наступна сторінка',
  selectAllRows: 'Обрати всі рядки',
  selectRow: 'Обрати',
  nameColumn: "Ім'я",
  addedColumn: 'Додано',
  lastSignInColumn: 'Останній вхід',
  addTitle: 'Додати співробітника',
  emailLabel: SIGN_IN_TEXT.emailLabel,
  emailInvalid: REGISTER_TEXT.emailInvalid,
  emailTooLong: EMAIL_TOO_LONG,
  emailTaken: 'Для цієї адреси вже є акаунт',
  roleLabel: 'Роль',
  hotelLabel: 'Готель',
  hotelSearch: 'Пошук',
  hotelRequired: 'Оберіть готель для рецепціоніста',
  addedTitle: 'Запрошення надіслано',
  selfRefusedTitle: 'Не можна заблокувати себе',
  selfRefusedReason: 'Ви не можете заблокувати або архівувати власний акаунт',
} as const;

/** The words of a status in a row and in the status filter. */
export const STATUS_WORD: Record<AccountStatus, string> = {
  [AccountStatus.Active]: 'Активний',
  [AccountStatus.Invited]: 'Запрошений',
  [AccountStatus.Blocked]: 'Заблокований',
  [AccountStatus.Archived]: 'Архівований',
};

/** What each action is called on the selection bar and in its question, and what it announces when it is done. */
export const ACTION_WORDS: Record<
  StaffAction,
  { button: string; oneQuestion: string; anyQuestion: RegExp; done?: string }
> = {
  [StaffAction.Block]: {
    button: 'Заблокувати',
    oneQuestion: 'Заблокувати акаунти?',
    anyQuestion: /^Заблокувати акаунт/,
    done: 'Акаунти заблоковано',
  },
  [StaffAction.Unblock]: {
    button: 'Розблокувати',
    oneQuestion: 'Розблокувати акаунт?',
    anyQuestion: /^Розблокувати акаунт/,
  },
  [StaffAction.Archive]: {
    button: 'Архівувати',
    oneQuestion: 'Архівувати акаунти?',
    anyQuestion: /^Архівувати акаунт/,
    done: 'Акаунти архівовано',
  },
};

/** The head's count on the staff tab: «1 співробітник», «2 співробітники», «5 співробітників». */
export function buildStaffCount(count: number): string {
  const word = pickPluralForm(count, PLURAL_LOCALE, {
    one: 'співробітник',
    few: 'співробітники',
    many: 'співробітників',
  });
  return `${count} ${word}`;
}

/** The head's count on the archive tab: «1 акаунт в архіві», «2 акаунти в архіві». */
export function buildArchiveCount(count: number): string {
  const word = pickPluralForm(count, PLURAL_LOCALE, {
    one: 'акаунт',
    few: 'акаунти',
    many: 'акаунтів',
  });
  return `${count} ${word} в архіві`;
}

/** The selection bar's count: «Вибрано 2 з 12». */
export function buildSelectedCount(selected: number, total: number): string {
  return `${STAFF_TEXT.selectedPrefix} ${selected} з ${total}`;
}

/** The question's count of chosen accounts: «Обрано 1 акаунт», «Обрано 2 акаунти». */
export function buildChosenCount(count: number): string {
  const word = pickPluralForm(count, PLURAL_LOCALE, {
    one: 'акаунт',
    few: 'акаунти',
    many: 'акаунтів',
  });
  return `Обрано ${count} ${word}`;
}

/** The address of the API's list of staff, which the page reads. */
export const STAFF_LIST_PATH = '/admin/staff';

/** The three statuses the staff tab's filter offers (the archive has no filter). */
export const FILTER_STATUSES = [
  AccountStatus.Active,
  AccountStatus.Invited,
  AccountStatus.Blocked,
] as const;
