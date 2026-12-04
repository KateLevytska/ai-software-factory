/** A room free for the whole searched stay, as the UI uses it (FE-DATA-03). */
export interface RoomOffersViewModel {
  readonly id: string;
  readonly roomType: string;
  readonly capacity: number;
  readonly pricePerNight: number;
  readonly currency: string;
}
