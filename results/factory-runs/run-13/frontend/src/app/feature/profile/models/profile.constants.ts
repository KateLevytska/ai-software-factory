import { MENU_TEXT } from '@shared/models/menu.constants';
import { FORM_FAILURE_TEXT } from '@shared/models/form-failure.constants';
import { COMMON_TEXT } from '@shared/models/common-text.constants';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';

/** User-facing text of the profile page (FE-TEXT-01), in the language of `identity.locale`. */
export const PROFILE_TEXT = {
  title: MENU_TEXT.profile,
  lead: ACCOUNT_FIELD_TEXT.profileLead,
  staffLead: 'Керуйте особистими даними',
  emailLabel: ACCOUNT_FIELD_TEXT.email,
  emailConfirmed: ACCOUNT_FIELD_TEXT.emailConfirmed,
  emailNotConfirmed: ACCOUNT_FIELD_TEXT.emailNotConfirmed,
  changePhoto: COMMON_TEXT.edit,
  changePhotoAria: 'Змінити фото',
  photoFailed: 'Не вдалося зберегти фото — спробуйте ще раз',
  saved: 'Дані збережено',
  savedDetail: "Ім'я, прізвище й телефон оновлено.",
  saveFailed: FORM_FAILURE_TEXT.kept,
  changeEmail: COMMON_TEXT.edit,
  changeEmailAria: 'Змінити електронну пошту',
  emailChangeFailed: FORM_FAILURE_TEXT.kept,
  emailChanged: 'E-mail змінено',
  emailChangedDetail: (email: string): string => `Тепер ви входите з адресою ${email}.`,
  passwordChanged: ACCOUNT_FIELD_TEXT.passwordChanged,
  passwordChangedDetail: 'Новий пароль уже діє.',
  loadFailedTitle: 'Не вдалося завантажити профіль',
  loadFailedHint: COMMON_TEXT.checkConnection,
  retry: COMMON_TEXT.retry,
} as const;
