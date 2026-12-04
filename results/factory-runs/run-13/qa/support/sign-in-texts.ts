/** The words of the sign-in page `/login` in the product's language (uk-UA), as the approved design writes them. */
export const SIGN_IN_TEXT = {
  heading: 'З поверненням',
  emailLabel: 'Електронна пошта',
  maskedLabel: 'Пароль',
  submitLabel: 'Увійти',
  registerLink: 'Зареєструватися',
  invitationLink: 'Прийняти',
};

/** The alerts over the sign-in form (the approved design's states), in the product's language. */
export const SIGN_IN_ALERT = {
  wrongCredentials: 'Невірна пошта або пароль',
  locked: 'Вхід тимчасово заблоковано',
  failed: 'Не вдалося увійти',
};

/** The line under the wrong-credentials alert: how many attempts are left. */
export function buildAttemptsLeftText(attemptsLeft: number): string {
  return `Залишилось спроб: ${attemptsLeft}`;
}

/** The line under the lock alert: how many minutes to wait. */
export function buildLockedText(minutes: number): string {
  return `Забагато невдалих спроб. Спробуйте знову через ${minutes} хв.`;
}
