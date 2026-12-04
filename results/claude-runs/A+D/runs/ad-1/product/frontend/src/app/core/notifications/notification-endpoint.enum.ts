/** Notification API paths (FE-DATA-02). */
export enum NotificationEndpoint {
  List = '/notifications',
  UnreadCount = '/notifications/unread-count',
  Read = '/notifications/{id}/read',
  ReadAll = '/notifications/read-all',
}
