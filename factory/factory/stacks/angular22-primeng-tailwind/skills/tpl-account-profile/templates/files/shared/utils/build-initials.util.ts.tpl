/** The initials shown instead of a missing profile photo: the first letters of the two names. */
export function buildInitials(firstName: string, lastName: string): string {
  return [firstName, lastName].map(name => name.trim().charAt(0).toUpperCase()).join('');
}
