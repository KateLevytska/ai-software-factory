/**
 * API paths of the person's own profile, written as the ApiContract writes them; services build a
 * URL only from these with buildApiPath, and the app's interceptor adds the base URL (FE-DATA-02, FE-DATA-04).
 */
export enum ProfileEndpoint {
  Own = '/me',
  Photo = '/me/photo',
  Password = '/me/password',
  EmailChange = '/me/email-change',
  EmailChangeConfirm = '/me/email-change/confirm',
}
