import { StaffRole, StaffStatus } from '@shared/api/generated/api-models';
import { UserRole } from '@core/auth/user-role.enum';
import { ROLE_LABELS } from '@core/layout/layout.constants';
import { STAFF_STATUS_WORDS, STAFF_TABLE_TEXT } from '@shared/models/staff-table.constants';
import { LAYOUT_TEXT } from '@core/layout/layout.constants';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import type { PluralWords } from '@shared/models/plural-words.model';
import type { SelectOption } from '@shared/models/select-option.model';
import type { TabItem } from '@shared/models/tab-item.model';
import { StaffAction } from './staff-action.enum';
import { StaffTab } from './staff-tab.enum';

/** User-facing text of the admin's staff page (FE-TEXT-01, the design's `admin-staff.md` §9), in the language of `identity.locale`. */
export const ADMIN_STAFF_TEXT = {
  title: LAYOUT_TEXT.adminStaff,
  lead: 'Додавайте рецепціоністів і адміністраторів та керуйте їхніми акаунтами',
  add: COMMON_TEXT.add,
  tabsLabel: 'Списки співробітників',
  search: "Пошук за ім'ям або e-mail",
  allStatuses: 'Усі статуси',
  noName: STAFF_TABLE_TEXT.noName,
  noValue: STAFF_TABLE_TEXT.noValue,
  you: STAFF_TABLE_TEXT.you,
  loading: STAFF_TABLE_TEXT.loading,
  emptyTitle: 'Нікого не знайдено',
  emptyHint: 'За цими умовами немає співробітників. Змініть пошук або статус.',
  archiveEmptyTitle: 'Архів порожній',
  archiveEmptyHint: 'Сюди потрапляють акаунти, які ви архівували.',
  reset: COMMON_TEXT.reset,
  errorTitle: 'Не вдалося завантажити співробітників',
  errorHint: COMMON_TEXT.checkConnection,
  retry: COMMON_TEXT.retry,
  clearSelection: COMMON_TEXT.cancel,
  clearSelectionLabel: 'Скасувати вибір',
  rowLabel: (name: string, email: string): string => (name === '' ? email : `${name}, ${email}`),
  count: (count: number, noun: string): string => `${count} ${noun}`,
  invitedTitle: 'Запрошення надіслано',
  invited: (email: string): string => `Код для входу надіслано на ${email}.`,
  addFailedTitle: 'Співробітника не додано',
  addFailed: 'Не вдалося додати співробітника. Спробуйте ще раз.',
} as const;

/** The tabs of the page, in order. */
export const STAFF_TABS: readonly TabItem[] = [
  { id: StaffTab.Staff, label: LAYOUT_TEXT.adminStaff },
  { id: StaffTab.Archive, label: STAFF_TABLE_TEXT.archiveTab },
];

/** «співробітник», «співробітники», «співробітників» by the plural category of the count. */
export const STAFF_WORDS: PluralWords = {
  zero: 'співробітників',
  one: 'співробітник',
  two: 'співробітники',
  few: 'співробітники',
  many: 'співробітників',
  other: 'співробітника',
};

/** «акаунт в архіві», «акаунти в архіві», «акаунтів в архіві» by the plural category of the count. */
export const ARCHIVED_ACCOUNT_WORDS: PluralWords = {
  zero: 'акаунтів в архіві',
  one: 'акаунт в архіві',
  two: 'акаунти в архіві',
  few: 'акаунти в архіві',
  many: 'акаунтів в архіві',
  other: 'акаунта в архіві',
};

/** «акаунт», «акаунти», «акаунтів» for the chosen accounts a question names. */
export const ACCOUNT_WORDS: PluralWords = {
  zero: 'акаунтів',
  one: 'акаунт',
  two: 'акаунти',
  few: 'акаунти',
  many: 'акаунтів',
  other: 'акаунта',
};

/** The role of an account in words. */
export const STAFF_ROLE_WORDS: Record<StaffRole, string> = {
  [StaffRole.Receptionist]: ROLE_LABELS[UserRole.Receptionist],
  [StaffRole.Admin]: ROLE_LABELS[UserRole.Admin],
};

/** The badge that draws each status. */
export const STAFF_STATUS_BADGES: Record<StaffStatus, BadgeVariant> = {
  [StaffStatus.Active]: BadgeVariant.Success,
  [StaffStatus.Invited]: BadgeVariant.Info,
  [StaffStatus.Blocked]: BadgeVariant.Danger,
  [StaffStatus.Archived]: BadgeVariant.Default,
};

/** The choices of the role field of the add dialog (DEF-FORM-01). */
export const STAFF_ROLE_OPTIONS: readonly SelectOption[] = [
  { value: StaffRole.Receptionist, label: STAFF_ROLE_WORDS[StaffRole.Receptionist] },
  { value: StaffRole.Admin, label: STAFF_ROLE_WORDS[StaffRole.Admin] },
];

/** The choices of the status filter: every status of the staff list (the archive has its own tab). */
export const STAFF_STATUS_OPTIONS: readonly SelectOption[] = [
  { value: '', label: ADMIN_STAFF_TEXT.allStatuses },
  ...[StaffStatus.Active, StaffStatus.Invited, StaffStatus.Blocked].map(status => ({
    value: status,
    label: STAFF_STATUS_WORDS[status],
  })),
];

/** What each action's question and its toast say (DEF-UI-14): the action's own word and the words around it. */
export const STAFF_ACTION_TEXT: Record<
  StaffAction,
  {
    readonly word: string;
    readonly title: string;
    readonly question: (count: number, noun: string, name: string) => string;
    readonly doneTitle: string;
    readonly done: (count: number) => string;
  }
> = {
  [StaffAction.Block]: {
    word: 'Заблокувати',
    title: 'Заблокувати акаунти?',
    question: (count, noun) =>
      `Обрано ${count} ${noun}. Їхні сесії завершаться, і вони не зможуть увійти, доки ви їх не розблокуєте.`,
    doneTitle: 'Акаунти заблоковано',
    done: count => `Заблоковано акаунтів: ${count}.`,
  },
  [StaffAction.Unblock]: {
    word: 'Розблокувати',
    title: 'Розблокувати акаунт?',
    question: (count, noun, name) =>
      count === 1
        ? `${name} зможе знову увійти в продукт.`
        : `Обрано ${count} ${noun}. Вони зможуть знову увійти в продукт.`,
    doneTitle: 'Акаунти розблоковано',
    done: count => `Розблоковано акаунтів: ${count}.`,
  },
  [StaffAction.Archive]: {
    word: 'Архівувати',
    title: 'Архівувати акаунти?',
    question: (count, noun) =>
      `Обрано ${count} ${noun}. Вони не зможуть увійти, а з архіву акаунт не повертається. Цю дію не можна відмінити.`,
    doneTitle: 'Акаунти архівовано',
    done: count => `Архівовано акаунтів: ${count}. Вони тепер у вкладці «Архів».`,
  },
};

/** Why the server refused an action (409), in words: the design's `#refused` toasts (AC-4). */
export const STAFF_REFUSAL_TEXT = {
  selfTitle: 'Не можна заблокувати себе',
  self: (name: string): string =>
    `Ви не можете заблокувати або архівувати власний акаунт — ${name}.`,
  lastAdminTitle: 'Це останній активний адміністратор',
  lastAdmin: (name: string): string =>
    `${name} — єдиний активний адміністратор. Спершу додайте іншого адміністратора.`,
  archivedTitle: 'Акаунт в архіві',
  archived: 'З архіву акаунт не повертається.',
  failedTitle: 'Дію не виконано',
  failed: 'Не вдалося виконати дію. Спробуйте ще раз.',
} as const;
