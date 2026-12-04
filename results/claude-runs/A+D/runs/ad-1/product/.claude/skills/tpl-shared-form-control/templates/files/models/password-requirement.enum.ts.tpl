/** What a new password must contain (BKG-AUTH-003, DEF-FLD-04), in the order the list shows them. */
export enum PasswordRequirement {
  Uppercase = 'uppercase',
  Lowercase = 'lowercase',
  Digit = 'digit',
  Special = 'special',
  Length = 'length',
}
