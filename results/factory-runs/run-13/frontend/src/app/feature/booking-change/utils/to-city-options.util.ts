import { DestinationKind, type DestinationPage } from '@shared/api/generated/api-models';
import type { SelectOption } from '@shared/models/select-option.model';

/** The cities of the destinations as the first step's choice lists them, by name as the API sorts them (UC-9). */
export function toCityOptions(page: DestinationPage): SelectOption[] {
  return page.items
    .filter(destination => destination.kind === DestinationKind.City)
    .map(destination => ({ value: destination.name, label: destination.name }));
}
