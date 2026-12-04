/** The rule of BKG-INV-003 a stay breaks first; values are the form error kinds. */
export enum StayRangeError {
  CheckInRequired = 'checkInRequired',
  CheckOutRequired = 'checkOutRequired',
  CheckInInPast = 'checkInInPast',
  CheckInTooFar = 'checkInTooFar',
  CheckOutNotAfterCheckIn = 'checkOutNotAfterCheckIn',
  StayTooLong = 'stayTooLong',
}
