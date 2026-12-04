import { DestinationKind } from '@shared/api/generated/api-models';

/** The value a destination has in the choice: its kind and its key (a city's name, a hotel's id). */
export function buildDestinationValue(kind: DestinationKind, key: string): string {
  return `${kind}:${key}`;
}
