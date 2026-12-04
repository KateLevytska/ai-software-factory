/** Authentication API paths (FE-DATA-02, FE-CQ-01). */
export enum AuthEndpoint {
  SignIn = '/auth/sign-in',
  Refresh = '/auth/refresh',
  SignOut = '/auth/sign-out',
  /** Registers a customer; the e-mail then waits for its code (UC-4). */
  Registrations = '/auth/registrations',
  /** Sends a new code to the e-mail of a registration. */
  RegistrationCode = '/auth/registrations/code',
  /** Confirms the e-mail with its code and signs the customer in. */
  RegistrationConfirm = '/auth/registrations/confirm',
  /** Sends a new code to an invited member of staff (UC-21). */
  InvitationCode = '/auth/invitations/code',
  /** The invited person sets their name and password with the code and is signed in (UC-21). */
  InvitationAccept = '/auth/invitations/accept',
  /** Sends the code that resets a forgotten password (UC-6). */
  PasswordResets = '/auth/password-resets',
  /** Sets the new password with that code (UC-6). */
  PasswordResetConfirm = '/auth/password-resets/confirm',
}
