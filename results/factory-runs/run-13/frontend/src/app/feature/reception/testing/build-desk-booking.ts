import { PRODUCT_CONFIG } from '@core/config/product.config';
import {
  BookingStatus,
  DeskAction,
  GuestKind,
  type DeskBooking,
  type DeskBookingPage,
  type DeskHotelList,
} from '@shared/api/generated/api-models';

/** A booking as the desk's API answers it: a customer's, waiting for the answer, unless told otherwise. */
export function buildDeskBooking(overrides: Partial<DeskBooking> = {}): DeskBooking {
  return {
    id: 'b-1',
    hotel: {
      id: 'h-1',
      name: 'Forest Lodge',
      city: 'Lviv',
      country: 'Ukraine',
      timeZone: 'Europe/Kyiv',
      checkInTime: PRODUCT_CONFIG.domain.stay.checkInTime,
    },
    room: { id: 'r-1', name: 'Стандарт 101', category: 'STANDARD' },
    checkIn: '2026-12-04',
    checkOut: '2026-12-06',
    nights: 2,
    guests: 2,
    status: BookingStatus.Requested,
    price: { amount: 2000, currency: PRODUCT_CONFIG.identity.currency },
    guest: {
      kind: GuestKind.Customer,
      firstName: 'Олена',
      lastName: 'Іваненко',
      phone: '+380671234567',
    },
    createdAt: '2026-12-01T10:00:00Z',
    rejectionReason: null,
    actions: [DeskAction.Confirm, DeskAction.RequestCall, DeskAction.Reject],
    ...overrides,
  } as unknown as DeskBooking;
}

/** A page of the desk's bookings as the API answers it. */
export function buildDeskPage(items: DeskBooking[], total = items.length): DeskBookingPage {
  return { items, total, page: 0, size: PRODUCT_CONFIG.domain.pages.desk };
}

/** The hotels a receptionist serves: one, or several when `count` says so. */
export function buildDeskHotels(count = 1): DeskHotelList {
  return {
    items: Array.from({ length: count }, (_, index) => ({
      id: `h-${index + 1}`,
      name: `Hotel ${index + 1}`,
      timeZone: 'Europe/Kyiv',
      rooms: [
        { id: `r-${index + 1}`, name: `Room ${index + 1}`, category: 'STANDARD', capacity: 2 },
      ],
    })),
  } as unknown as DeskHotelList;
}
