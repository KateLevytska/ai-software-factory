/** The steps of the password reset page, in the order a person goes through them. */
export enum PasswordResetStep {
  /** The e-mail the code is sent to. */
  Email = 'email',
  /** The code and the new password. */
  Code = 'code',
  /** The password is changed: the way to sign in. */
  Done = 'done',
}
