import { RoomOffer } from '@shared/api/generated/api-models';
import { FactLook } from '@shared/models/hotel-facts.constants';

/** A room offer as its card and dialog show it: the API's offer with its words. */
export interface OfferView extends RoomOffer {
  readonly facts: string;
  readonly featureLooks: readonly FactLook[];
  readonly perNight: string;
  readonly forStay: string;
}
