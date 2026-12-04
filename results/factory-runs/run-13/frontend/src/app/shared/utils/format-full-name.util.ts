/** A person's first and last name as one line: «Олена Коваль». */
export function formatFullName(person: { firstName: string; lastName: string }): string {
  return `${person.firstName} ${person.lastName}`;
}
