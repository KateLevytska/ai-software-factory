/** Account API paths of the session and its codes (FE-DATA-02, FE-CQ-01). */
export enum AuthEndpoint {
  Login = '/auth/login',
  Register = '/auth/register',
  Refresh = '/auth/refresh',
  Logout = '/auth/logout',
  PasswordReset = '/auth/password-reset',
  PasswordResetConfirm = '/auth/password-reset/confirm',
  InvitationAccept = '/auth/invitation/accept',
  InvitationResend = '/auth/invitation/resend',
  EmailConfirmation = '/me/email-confirmation',
  EmailConfirmationConfirm = '/me/email-confirmation/confirm',
}
