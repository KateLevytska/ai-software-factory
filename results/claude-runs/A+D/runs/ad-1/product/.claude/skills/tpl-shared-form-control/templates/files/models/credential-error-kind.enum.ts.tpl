/** Kinds of credential errors a password field shows as its own lines rather than as messages. */
export enum CredentialErrorKind {
  /** Angular's `pattern` rule: BKG-AUTH-003 not met, shown by the requirement lines (DEF-FLD-04). */
  Pattern = 'pattern',
  /** DEF-ACC-04: the confirm field differs from the new password, shown by the match line. */
  PasswordMismatch = 'password-mismatch',
}
