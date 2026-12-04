/** What a password must have (BKG-AUTH-003, DEF-FLD-04): each one is met or not. */
export enum PasswordRequirement {
  Length = 'length',
  Lowercase = 'lowercase',
  Uppercase = 'uppercase',
  Digit = 'digit',
  SpecialCharacter = 'specialCharacter',
}
