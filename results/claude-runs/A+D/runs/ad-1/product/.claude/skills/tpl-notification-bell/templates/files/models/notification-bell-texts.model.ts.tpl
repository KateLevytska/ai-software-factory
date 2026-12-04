/** Texts of the notification bell, from the shell's constants (FE-TEXT-01). */
export interface NotificationBellTexts {
  /** The button's accessible name with the unread count: "Сповіщення, 3 непрочитані". */
  readonly button: (unread: number) => string;
  readonly heading: string;
  readonly empty: string;
  readonly readAll: string;
  readonly more: string;
  /** For screen readers on an unread item: "Непрочитане". */
  readonly unread: string;
}
