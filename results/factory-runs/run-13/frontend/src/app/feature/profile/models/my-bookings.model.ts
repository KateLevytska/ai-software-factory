import type { BookingTab, Photo } from '@shared/api/generated/api-models';
import type { BadgeVariant } from '@shared/models/badge-variant.enum';
import type { ServerRefusal } from '@shared/validators/validate-server-refusal.validator';

/** One booking of the list as its card says it. */
export interface MyBookingCardViewModel {
  readonly id: string;
  /** The hotel's id for its score; none for a hotel deleted since, which has no page. */
  readonly hotelId: string | null;
  readonly hotelName: string;
  readonly place: string;
  readonly photo: Photo | null;
  readonly stateText: string;
  readonly badge: BadgeVariant;
  readonly dates: string;
  readonly nights: string;
  readonly guests: string;
  readonly price: string;
  /** The API says the customer may change it now (BKG-LC-002). */
  readonly canChange: boolean;
  /** The API says the customer may cancel it now (BKG-LC-002). */
  readonly canCancel: boolean;
  /** The API says the stay is completed and has no review yet (BKG-REV-001). */
  readonly canReview: boolean;
  /** A review of this booking was left: «Відгук залишено» takes the action's place. */
  readonly hasReview: boolean;
}

/** A page of the list with the count of its pages. */
export interface MyBookingsListViewModel {
  readonly items: readonly MyBookingCardViewModel[];
  readonly total: number;
  readonly pageCount: number;
}

/** The stay of a booking as the details list it. */
export interface MyBookingStayViewModel {
  readonly checkIn: string;
  readonly checkInTime: string;
  readonly checkOut: string;
  readonly guests: string;
  readonly nights: string;
  readonly pricePerNight: string;
  readonly priceForStay: string;
}

/** One booking as its details say it: the card's words and what only the details show. */
export interface MyBookingDetailsViewModel extends MyBookingCardViewModel {
  readonly room: string;
  /** When the booking was made, in the hotel's time zone. */
  readonly createdAt: string;
  /** The hotel's time zone in words. */
  readonly timeZone: string;
  /** Why the hotel rejected it; none for any other state. */
  readonly rejectionReason: string | null;
  /** The route of the hotel's page; none for a hotel deleted since. */
  readonly hotelLink: readonly string[] | null;
  readonly stay: MyBookingStayViewModel;
}

/** What `/profile` asks of the bookings section: the tab, the page (from 1) and the booking whose details are open. */
export interface MyBookingsParams {
  readonly tab: BookingTab;
  readonly page: number;
  readonly bookingId: string | null;
}

/** What the customer fills in the review dialog: the stars and the comment, either may be empty but not both (BKG-REV-001). */
export interface ReviewChange {
  readonly rating: number | null;
  readonly comment: string;
}

/** The fields of the review the server refused, each with the value that was sent (FE-ERR-03). */
export type ReviewRefusals = Partial<Record<keyof ReviewChange, ServerRefusal>>;
