/** Which field of the add dialog chooses a receptionist's hotels. */
export enum HotelField {
  /** An admin has no hotel. */
  None = 'none',
  /** A receptionist serves one hotel: a select. */
  One = 'one',
  /** A receptionist may serve several: a multiselect. */
  Several = 'several',
}
