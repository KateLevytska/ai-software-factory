/** One notification as the bell's list says it (FE-DATA-03): words, and where its row leads. */
export interface NotificationViewModel {
  readonly id: string;
  readonly title: string;
  /** The hotel and the dates, and the reason of a rejection. */
  readonly details: string;
  /** «5 хв тому». */
  readonly time: string;
  readonly unread: boolean;
  /** The booking it names, opened by role (UC-13, UC-14). */
  readonly link: readonly string[];
  readonly queryParams: Readonly<Record<string, string>>;
}
