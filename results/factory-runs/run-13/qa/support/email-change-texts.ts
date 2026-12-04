/** The words of the profile's e-mail row and of the change-of-e-mail dialog in the product's language (uk-UA), as the approved design (profile.md) writes them. */
export const EMAIL_CHANGE_TEXT = {
  rowButton: 'Змінити електронну пошту',
  dialogTitle: 'Змінити e-mail',
  emailLabel: 'Нова електронна пошта',
  send: 'Надіслати',
  codeTitle: 'Введіть код',
  confirm: 'Змінити',
  taken: 'На цю пошту вже є обліковий запис — вкажіть іншу',
  toastTitle: 'E-mail змінено',
};

/** The toast after the change: names the new e-mail the person signs in with now. */
export function buildChangedToastText(email: string): string {
  return `Тепер ви входите з адресою ${email}.`;
}
