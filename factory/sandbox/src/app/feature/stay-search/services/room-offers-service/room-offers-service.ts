import { Service, Signal } from '@angular/core';
import { HttpParams, httpResource } from '@angular/common/http';
import type { RoomOfferResponse } from '@shared/api/generated/api-models';
import { RoomOfferEndpoint } from '../../models/room-offer-endpoint.enum';
import { RoomOffersViewModel } from '../../models/room-offers.model';

/** Reads rooms that are free for a stay; the server is the source of availability (BKG-INV-001). */
@Service()
export class RoomOffersService {
  /** Idle until a valid stay is given, so an invalid stay never triggers a request. */
  listResource(query: Signal<Readonly<Record<string, string>> | undefined>) {
    return httpResource<RoomOffersViewModel[]>(
      () => {
        const params = query();
        return params
          ? {
              url: RoomOfferEndpoint.List,
              params: new HttpParams({ fromObject: params }),
            }
          : undefined;
      },
      { parse: raw => (raw as RoomOfferResponse[]).map(toViewModel) }
    );
  }
}

function toViewModel(dto: RoomOfferResponse): RoomOffersViewModel {
  return {
    id: dto.roomId,
    roomType: dto.roomType,
    capacity: dto.capacity,
    pricePerNight: dto.pricePerNight,
    currency: dto.currency,
  };
}
