import { ACCOUNT_FIELD_TEXT } from './account-field.constants';
import { COMMON_TEXT } from './common-text.constants';

/** Texts of the header and its menus (FE-TEXT-01), in the language of `identity.locale`. */
export const MENU_TEXT = {
  mainNav: 'Основне меню',
  menu: 'Меню',
  close: COMMON_TEXT.close,
  profileMenu: 'Профіль',
  account: 'Обліковий запис',
  profile: 'Мій профіль',
  signOut: COMMON_TEXT.exit,
  signIn: ACCOUNT_FIELD_TEXT.signIn,
} as const;
