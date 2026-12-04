/** Why a change was refused (409): the one thing the page does differently for each. */
export enum ChangeRefusal {
  /** BKG-LC-002: the booking can no longer be changed. */
  WindowClosed = 'window-closed',
  /** BKG-INV-001: the room was taken meanwhile. */
  RoomTaken = 'room-taken',
  /** Not a 409: the request's own message is shown. */
  Other = 'other',
}
