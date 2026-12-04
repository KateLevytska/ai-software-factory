/** What the room's dialog says now (`booking.html`): the dialog is one place, its content follows the step. */
export enum BookingStep {
  /** The room, the stay and its price, with «Забронювати». */
  Room = 'room',
  /** The same room for a receptionist or an admin, who are not offered the booking. */
  Details = 'details',
  /** A visitor without a session is asked to sign in. */
  SignIn = 'sign-in',
  /** A customer without a phone is asked for it. */
  Phone = 'phone',
  /** The room was booked by someone else meanwhile. */
  Taken = 'taken',
  /** The request failed: nothing was booked, and the same request may be sent again. */
  Failed = 'failed',
  /** The API refused the stay or the guests (422): the same request is refused again, so the person changes the search. */
  Refused = 'refused',
  /** The booking is made and waits for the hotel. */
  Booked = 'booked',
}
