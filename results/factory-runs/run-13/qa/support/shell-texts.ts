import { PRODUCT_CONFIG } from './product.ts';

/** The words of the shell and the not-found page in the product's language (uk-UA), written once. */
export const SHELL_TEXT = {
  productName: PRODUCT_CONFIG.identity.name,
  mainMenu: 'Основне меню',
  home: 'Головна',
  signIn: 'Увійти',
  openMenu: 'Меню',
  closeMenu: 'Закрити',
  menuDialog: 'Меню',
  notFoundHeading: 'Сторінку не знайдено',
  notFoundHint:
    'За цією адресою нічого немає. Перевірте посилання або поверніться на головну сторінку.',
  rightsReserved: 'Усі права захищено.',
};

/** The footer's line: the copyright sign, the year, the product's name. */
export function buildCopyright(year: number): string {
  return `© ${year} ${SHELL_TEXT.productName}. ${SHELL_TEXT.rightsReserved}`;
}

/** An address no page answers to. */
export const UNKNOWN_ROUTE = '/qa-no-such-page';

/** Addresses no page answers to: one segment, and a nested one. */
export const UNKNOWN_ROUTES = [UNKNOWN_ROUTE, '/qa/deeper/no-such-page'];
