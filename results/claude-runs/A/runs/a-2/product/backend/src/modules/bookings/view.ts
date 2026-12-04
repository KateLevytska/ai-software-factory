import type { Db } from '../../core/db.ts';
import { ACTIVE_BOOKING_STATUSES, type BookingStatus, type Role } from '../../core/db-types.ts';
import { daysBetween, todayIn } from '../../core/dates.ts';
import { fileUrl } from '../../core/storage.ts';
import { changeDeadline } from './stay.ts';

/** Bookings joined with their hotel, room, customer and review: what every booking card shows. */
export function bookingViews(db: Db) {
  return db
    .selectFrom('bookings as b')
    .innerJoin('hotels as h', 'h.id', 'b.hotel_id')
    .innerJoin('rooms as r', 'r.id', 'b.room_id')
    .leftJoin('users as c', 'c.id', 'b.customer_id')
    .leftJoin('reviews as v', 'v.booking_id', 'b.id')
    .select([
      'b.id',
      'b.hotel_id',
      'b.room_id',
      'b.customer_id',
      'b.visitor_name',
      'b.visitor_phone',
      'b.visitor_email',
      'b.guests',
      'b.check_in',
      'b.check_out',
      'b.price_per_night',
      'b.total_price',
      'b.status',
      'b.rejection_reason',
      'b.created_by',
      'b.created_at',
      'b.updated_at',
      'h.name as hotel_name',
      'h.city as hotel_city',
      'h.address as hotel_address',
      'h.time_zone as hotel_time_zone',
      'h.check_in_time as hotel_check_in_time',
      'h.check_out_time as hotel_check_out_time',
      'r.number as room_number',
      'r.name as room_name',
      'r.category as room_category',
      'r.capacity as room_capacity',
      'c.first_name as customer_first_name',
      'c.last_name as customer_last_name',
      'c.email as customer_email',
      'c.phone as customer_phone',
      'v.id as review_id',
      'v.stars as review_stars',
      'v.comment as review_comment',
      'v.created_at as review_created_at',
    ])
    .select((eb) =>
      eb
        .selectFrom('photos as p')
        .select('p.storage_key')
        .whereRef('p.hotel_id', '=', 'b.hotel_id')
        .orderBy('p.position')
        .orderBy('p.id')
        .limit(1)
        .as('hotel_photo_key'),
    )
    .select((eb) =>
      eb.selectFrom('users as creator').select('creator.role').whereRef('creator.id', '=', 'b.created_by').as('creator_role'),
    );
}

export type BookingView = Awaited<ReturnType<ReturnType<typeof bookingViews>['executeTakeFirstOrThrow']>>;

export async function loadBookingView(db: Db, id: number): Promise<BookingView | undefined> {
  return bookingViews(db).where('b.id', '=', id).executeTakeFirst();
}

export const isActive = (status: BookingStatus) => ACTIVE_BOOKING_STATUSES.includes(status);

export type BookingScope = 'upcoming' | 'past' | 'cancelled';

export function scopeOf(view: BookingView, today: string): BookingScope {
  if (view.status === 'cancelled' || view.status === 'rejected') return 'cancelled';
  return view.check_out > today ? 'upcoming' : 'past';
}

/** What a viewer may do with a booking now. */
export function bookingActions(view: BookingView, now: Date, viewerRole: Role) {
  const today = todayIn(view.hotel_time_zone, now);
  const deadline = changeDeadline(view.check_in, view.hotel_check_in_time, view.hotel_time_zone);
  const stayNotOver = view.check_out > today;
  if (viewerRole === 'customer') {
    const editable = isActive(view.status) && now < deadline;
    return {
      canChange: editable,
      canCancel: editable,
      canReview: view.status === 'confirmed' && today >= view.check_out && view.review_id === null,
    };
  }
  const handled = view.status === 'confirmed' || view.status === 'call_requested';
  return {
    canConfirm: (view.status === 'pending' || view.status === 'call_requested') && stayNotOver,
    canRequestCall: view.status === 'pending' && stayNotOver,
    canReject: (view.status === 'pending' || view.status === 'call_requested') && stayNotOver,
    canChange: handled && stayNotOver,
    canCancel: handled && stayNotOver,
  };
}

export function bookingReference(id: number): string {
  return `YC-${String(id).padStart(6, '0')}`;
}

/** A booking as the API shows it to its customer or to the hotel's desk. */
export function presentBooking(view: BookingView, now: Date, viewerRole: Role) {
  const today = todayIn(view.hotel_time_zone, now);
  const isVisitor = view.customer_id === null;
  return {
    id: view.id,
    reference: bookingReference(view.id),
    status: view.status,
    scope: scopeOf(view, today),
    rejectionReason: view.rejection_reason,
    checkIn: view.check_in,
    checkOut: view.check_out,
    nights: daysBetween(view.check_in, view.check_out),
    guests: view.guests,
    pricePerNight: view.price_per_night,
    totalPrice: view.total_price,
    createdAt: view.created_at.toISOString(),
    updatedAt: view.updated_at.toISOString(),
    createdByHotel: view.creator_role === 'receptionist',
    changeDeadline: changeDeadline(view.check_in, view.hotel_check_in_time, view.hotel_time_zone).toISOString(),
    hotel: {
      id: view.hotel_id,
      name: view.hotel_name,
      city: view.hotel_city,
      address: view.hotel_address,
      timeZone: view.hotel_time_zone,
      today,
      photoUrl: fileUrl(view.hotel_photo_key),
    },
    room: {
      id: view.room_id,
      number: view.room_number,
      name: view.room_name,
      category: view.room_category,
      capacity: view.room_capacity,
    },
    guest: {
      kind: isVisitor ? ('visitor' as const) : ('customer' as const),
      customerId: view.customer_id,
      name: isVisitor ? (view.visitor_name ?? '') : `${view.customer_first_name ?? ''} ${view.customer_last_name ?? ''}`.trim(),
      phone: isVisitor ? view.visitor_phone : view.customer_phone,
      email: isVisitor ? view.visitor_email : view.customer_email,
    },
    review:
      view.review_id === null
        ? null
        : {
            stars: view.review_stars,
            comment: view.review_comment,
            createdAt: view.review_created_at?.toISOString() ?? null,
          },
    actions: bookingActions(view, now, viewerRole),
  };
}

export type PresentedBooking = ReturnType<typeof presentBooking>;
