import type { ProductConfig } from '../app/core/api/models';

/** The product's variables as the API serves them, for unit tests. */
export const TEST_CONFIG: ProductConfig = {
  identity: { name: 'YourChoice', locale: 'uk-UA', currency: 'UAH', currencySymbol: '₴' },
  domain: {
    staff: { hotelsPerReceptionist: 1 },
    stay: { changeWindowHours: 24, windowDays: 365, maxNights: 30, maxGuestsPerRoom: 8 },
    pages: { hotels: 12, bookings: 20 },
    home: { popularHotels: 6 },
    notifications: { pollSeconds: 30 },
  },
  fields: {
    ratingMin: 1,
    ratingMax: 5,
    reviewCommentMax: 2000,
    rejectionReasonMax: 500,
    nameMax: 60,
    phonePattern: '^\\+?[0-9 ()-]{10,20}$',
  },
  catalog: {
    amenities: [{ code: 'wifi', label: 'Wi-Fi' }],
    roomCategories: [{ code: 'standard', label: 'Стандарт' }],
  },
  accounts: { confirmationCodeDigits: 6, password: { minLength: 8, maxLength: 72 }, photoMaxBytes: 5242880 },
};
