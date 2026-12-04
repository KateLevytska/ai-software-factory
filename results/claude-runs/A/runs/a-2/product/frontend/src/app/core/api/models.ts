/** The shapes the API answers with (backend/src/modules/**). */

export type Role = 'customer' | 'receptionist' | 'admin';
export type AccountStatus = 'active' | 'blocked' | 'archived';
export type BookingStatus = 'pending' | 'confirmed' | 'call_requested' | 'rejected' | 'cancelled';
export type BookingScope = 'upcoming' | 'past' | 'cancelled';
export type HotelSort = 'popularity' | 'price_asc' | 'price_desc';

export interface CatalogItem {
  code: string;
  label: string;
}

export interface ProductConfig {
  identity: { name: string; locale: string; currency: string; currencySymbol: string };
  domain: {
    staff: { hotelsPerReceptionist: number };
    stay: { changeWindowHours: number; windowDays: number; maxNights: number; maxGuestsPerRoom: number };
    pages: { hotels: number; bookings: number };
    home: { popularHotels: number };
    notifications: { pollSeconds: number };
  };
  fields: {
    ratingMin: number;
    ratingMax: number;
    reviewCommentMax: number;
    rejectionReasonMax: number;
    nameMax: number;
    phonePattern: string;
  };
  catalog: { amenities: CatalogItem[]; roomCategories: CatalogItem[] };
  accounts: {
    confirmationCodeDigits: number;
    password: { minLength: number; maxLength: number };
    photoMaxBytes: number;
  };
}

export interface User {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: Role;
  hotelId: number | null;
  status: AccountStatus;
  photoUrl: string | null;
  emailConfirmed: boolean;
}

export interface Session {
  token: string;
  user: User;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Photo {
  id: number;
  url: string;
}

export interface HotelCard {
  id: number;
  name: string;
  city: string;
  address: string;
  amenities: string[];
  priceFrom: number;
  photoUrl: string | null;
  score: number | null;
  reviewsCount: number;
}

export interface Review {
  id: number;
  stars: number | null;
  comment: string | null;
  author: string;
  createdAt: string;
}

export interface HotelDetails {
  id: number;
  name: string;
  city: string;
  address: string;
  timeZone: string;
  today: string;
  description: string;
  amenities: string[];
  checkInTime: string;
  checkOutTime: string;
  photos: Photo[];
  photoUrl: string | null;
  priceFrom: number | null;
  maxGuests: number | null;
  score: number | null;
  reviewsCount: number;
  reviews: Review[];
}

export interface Room {
  id: number;
  hotelId: number;
  number: string;
  name: string;
  category: string;
  capacity: number;
  pricePerNight: number;
  area: number | null;
  beds: string;
  description: string;
  amenities: string[];
  active: boolean;
  photos: Photo[];
  nights: number | null;
  stayPrice: number | null;
}

export interface BookingActions {
  canChange: boolean;
  canCancel: boolean;
  canReview?: boolean;
  canConfirm?: boolean;
  canRequestCall?: boolean;
  canReject?: boolean;
}

export interface Booking {
  id: number;
  reference: string;
  status: BookingStatus;
  scope: BookingScope;
  rejectionReason: string | null;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  pricePerNight: number;
  totalPrice: number;
  createdAt: string;
  updatedAt: string;
  createdByHotel: boolean;
  changeDeadline: string;
  hotel: { id: number; name: string; city: string; address: string; timeZone: string; today: string; photoUrl: string | null };
  room: { id: number; number: string; name: string; category: string; capacity: number };
  guest: { kind: 'customer' | 'visitor'; customerId: number | null; name: string; phone: string | null; email: string | null };
  review: { stars: number | null; comment: string | null; createdAt: string | null } | null;
  actions: BookingActions;
}

export interface AppNotification {
  id: number;
  kind: string;
  bookingId: number | null;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface StaffMember extends User {
  hotelName: string | null;
  invitationPending: boolean;
}

export interface AdminHotel {
  id: number;
  name: string;
  city: string;
  address: string;
  timeZone: string;
  description: string;
  amenities: string[];
  checkInTime: string;
  checkOutTime: string;
  photos: Photo[];
  roomsCount: number;
}

export interface DeskHotel {
  id: number;
  name: string;
  city: string;
  timeZone: string;
  today: string;
}

export interface HotelReportRow {
  hotelId: number;
  hotel: string;
  city: string;
  rooms: number;
  bookings: number;
  nights: number;
  revenue: number;
  occupancy: number;
  cancelled: number;
  rejected: number;
  reviews: number;
  averageStars: number | null;
}

export interface ReceptionistReportRow {
  receptionistId: number;
  name: string;
  email: string;
  hotel: string;
  status: AccountStatus;
  created: number;
  confirmed: number;
  callRequests: number;
  rejected: number;
  changed: number;
  cancelled: number;
  bookings: number;
  nights: number;
  revenue: number;
}

export interface StayRequest {
  roomId: number;
  checkIn: string;
  checkOut: string;
  guests: number;
}
