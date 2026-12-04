/** The contract's paths of the notifications (FE-DATA-02). */
export enum NotificationEndpoint {
  List = '/notifications',
  Unread = '/notifications/unread',
  Item = '/notifications/{notificationId}/read',
  ReadAll = '/notifications/read-all',
}
