/** Texts of `ht-notification-bell` (FE-TEXT-01), in the language of `identity.locale`. */
export const NOTIFICATION_BELL_TEXT = {
  /** The bell's name when the count is not known. */
  title: 'Сповіщення',
  /** The words the badge's number ends, with the space before it: «Сповіщення, непрочитаних: 3». */
  unread: 'Сповіщення, непрочитаних: ',
  /** The same sentence when nothing is unread: no badge, the words alone. */
  noneUnread: 'Сповіщення, непрочитаних: 0',
} as const;

/** The classes of the bell's button, as the template of `ht-notification-bell` draws it (FE-UI-05). */
export const NOTIFICATION_BELL_CLASS =
  'relative grid size-control place-items-center rounded-control border border-transparent on-canvas text-text hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
