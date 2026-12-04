import { Service } from '@angular/core';
import { httpResource } from '@angular/common/http';
import type { DestinationPage } from '@shared/api/generated/api-models';
import type { SelectOption } from '@shared/models/select-option.model';
import { HOTELS_CONFIG } from '../../hotels.config';
import { DestinationsEndpoint } from '@shared/models/destinations-endpoint.enum';
import { toDestinationOptions } from '../../utils/to-destination-options.util';

/** Reads the destinations to choose from — the cities, then the hotels — through the API (BKG-RES-002). */
@Service()
export class DestinationsService {
  /** The choices of the destination field, by name as the API sorts them. */
  listResource() {
    return httpResource<readonly SelectOption[]>(
      () => ({ url: DestinationsEndpoint.List, params: { size: HOTELS_CONFIG.destinationsSize } }),
      { parse: raw => toDestinationOptions(raw as DestinationPage) }
    );
  }
}
