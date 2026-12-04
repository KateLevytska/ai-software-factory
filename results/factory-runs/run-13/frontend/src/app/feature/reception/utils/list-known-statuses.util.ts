import { BookingStatus } from '@shared/api/generated/api-models';

const KNOWN_STATUSES: readonly string[] = Object.values(BookingStatus);

/** The states of a list that the product knows, each once and in the order given; a stranger's state is left out. */
export function listKnownStatuses(values: readonly string[]): BookingStatus[] {
  const known = values.filter(value => KNOWN_STATUSES.includes(value)) as BookingStatus[];
  return [...new Set(known)];
}
