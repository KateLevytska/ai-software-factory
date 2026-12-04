/** A notification as the bell lists it, mapped once from the API (fe-api-models). */
export interface NotificationItem {
  readonly id: string;
  /** Its type in words: "Бронювання підтверджено". */
  readonly title: string;
  /** What it is about: "Forest Lodge · 12–15 грудня". */
  readonly details: string;
  /** A rejection's reason; none for other types. */
  readonly reason: string | null;
  /** How long ago: "2 год тому". */
  readonly time: string;
  readonly unread: boolean;
}
