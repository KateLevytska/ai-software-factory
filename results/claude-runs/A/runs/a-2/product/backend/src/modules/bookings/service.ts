import type { AppDeps } from '../../app.ts';
import type { Db } from '../../core/db.ts';
import type { BookingAction, BookingStatus, User } from '../../core/db-types.ts';
import { daysBetween, todayIn } from '../../core/dates.ts';
import { AppError, invalid, notFound } from '../../core/errors.ts';
import { stayProblems } from './stay.ts';
import { bookingReference, loadBookingView, type BookingView } from './view.ts';
import { deskOf, notifyUsers, sendLetter, type NotificationMessage } from '../notifications/service.ts';

type Deps = Pick<AppDeps, 'db' | 'mailer' | 'clock'>;

export interface StayInput {
  roomId: number;
  checkIn: string;
  checkOut: string;
  guests: number;
}

export type BookingFor = { customerId: number } | { visitor: { name: string; phone: string; email: string | null } };

const roomTaken = () =>
  new AppError(409, 'ROOM_NOT_AVAILABLE', 'Цей номер уже зайнятий на вибрані дати. Виберіть інші дати або інший номер');

/** PostgreSQL refused a second booking of a room for a night (the bookings_no_double_booking constraint). */
function isDoubleBooking(error: unknown): boolean {
  return (error as { code?: string; constraint?: string }).code === '23P01';
}

async function roomForStay(db: Db, input: StayInput, now: Date, options: { hotelId?: number; allowPastCheckIn?: boolean }) {
  const room = await db
    .selectFrom('rooms as r')
    .innerJoin('hotels as h', 'h.id', 'r.hotel_id')
    .select(['r.id', 'r.hotel_id', 'r.capacity', 'r.price_per_night', 'r.active', 'h.time_zone'])
    .where('r.id', '=', input.roomId)
    .executeTakeFirst();
  if (!room || !room.active || (options.hotelId !== undefined && room.hotel_id !== options.hotelId)) {
    throw invalid({ roomId: 'Номер не знайдено. Виберіть номер зі списку вільних' });
  }
  const problems = stayProblems(input.checkIn, input.checkOut, todayIn(room.time_zone, now), {
    allowPastCheckIn: options.allowPastCheckIn ?? false,
  });
  if (problems) throw invalid(problems);
  if (input.guests > room.capacity) {
    throw invalid({
      guests: `У цьому номері можуть жити до ${room.capacity} гостей. Зменште кількість гостей або виберіть інший номер`,
    });
  }
  return room;
}

async function recordEvent(db: Db, bookingId: number, actorId: number, action: BookingAction, details: object = {}) {
  await db
    .insertInto('booking_events')
    .values({ booking_id: bookingId, actor_id: actorId, action, details: JSON.stringify(details) })
    .execute();
}

export async function createBooking(
  deps: Deps,
  actor: User,
  input: StayInput,
  bookingFor: BookingFor,
  status: BookingStatus,
  options: { hotelId?: number } = {},
): Promise<BookingView> {
  const room = await roomForStay(deps.db, input, deps.clock(), options);
  const nights = daysBetween(input.checkIn, input.checkOut);
  try {
    const id = await deps.db.transaction().execute(async (trx) => {
      const booking = await trx
        .insertInto('bookings')
        .values({
          hotel_id: room.hotel_id,
          room_id: room.id,
          customer_id: 'customerId' in bookingFor ? bookingFor.customerId : null,
          visitor_name: 'visitor' in bookingFor ? bookingFor.visitor.name : null,
          visitor_phone: 'visitor' in bookingFor ? bookingFor.visitor.phone : null,
          visitor_email: 'visitor' in bookingFor ? bookingFor.visitor.email : null,
          guests: input.guests,
          check_in: input.checkIn,
          check_out: input.checkOut,
          price_per_night: room.price_per_night,
          total_price: room.price_per_night * nights,
          status,
          rejection_reason: null,
          created_by: actor.id,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      await recordEvent(trx, booking.id, actor.id, 'created');
      return booking.id;
    });
    return (await loadBookingView(deps.db, id))!;
  } catch (error) {
    if (isDoubleBooking(error)) throw roomTaken();
    throw error;
  }
}

/** Moves a booking to other dates, guests or room; refuses if another booking holds the room. */
export async function changeBooking(
  deps: Deps,
  actor: User,
  booking: BookingView,
  input: StayInput,
  status: BookingStatus,
  options: { hotelId?: number } = {},
): Promise<BookingView> {
  const allowPastCheckIn = input.checkIn === booking.check_in && options.hotelId !== undefined;
  const room = await roomForStay(deps.db, input, deps.clock(), { ...options, allowPastCheckIn });
  const nights = daysBetween(input.checkIn, input.checkOut);
  try {
    await deps.db.transaction().execute(async (trx) => {
      const updated = await trx
        .updateTable('bookings')
        .set({
          hotel_id: room.hotel_id,
          room_id: room.id,
          guests: input.guests,
          check_in: input.checkIn,
          check_out: input.checkOut,
          price_per_night: room.price_per_night,
          total_price: room.price_per_night * nights,
          status,
          rejection_reason: null,
          updated_at: deps.clock(),
        })
        .where('id', '=', booking.id)
        .where('status', '=', booking.status)
        .executeTakeFirst();
      if (updated.numUpdatedRows === 0n) throw staleBooking();
      await recordEvent(trx, booking.id, actor.id, 'changed', {
        from: { roomId: booking.room_id, checkIn: booking.check_in, checkOut: booking.check_out, guests: booking.guests },
        to: input,
      });
    });
  } catch (error) {
    if (isDoubleBooking(error)) throw roomTaken();
    throw error;
  }
  return (await loadBookingView(deps.db, booking.id))!;
}

const staleBooking = () =>
  new AppError(409, 'BOOKING_STATE_CHANGED', 'Стан бронювання щойно змінився. Оновіть сторінку і спробуйте ще раз');

/** Moves a booking from one of the expected states to the next one. */
export async function transition(
  deps: Deps,
  actor: User,
  booking: BookingView,
  from: BookingStatus[],
  to: BookingStatus,
  action: BookingAction,
  reason: string | null = null,
): Promise<BookingView> {
  if (!from.includes(booking.status)) throw staleBooking();
  await deps.db.transaction().execute(async (trx) => {
    const updated = await trx
      .updateTable('bookings')
      .set({ status: to, rejection_reason: reason, updated_at: deps.clock() })
      .where('id', '=', booking.id)
      .where('status', 'in', from)
      .executeTakeFirst();
    if (updated.numUpdatedRows === 0n) throw staleBooking();
    await recordEvent(trx, booking.id, actor.id, action, reason ? { reason } : {});
  });
  return (await loadBookingView(deps.db, booking.id))!;
}

export async function loadOr404(db: Db, id: number, belongs: (view: BookingView) => boolean): Promise<BookingView> {
  const view = await loadBookingView(db, id);
  // Someone else's booking looks the same as a missing one.
  if (!view || !belongs(view)) throw notFound('Бронювання не знайдено');
  return view;
}

const dateFormat = new Intl.DateTimeFormat('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const formatDate = (date: string) => dateFormat.format(new Date(`${date}T00:00:00Z`));

export function describe(view: BookingView): string {
  return `Бронювання ${bookingReference(view.id)}: «${view.hotel_name}», номер ${view.room_number}, ${formatDate(view.check_in)} – ${formatDate(view.check_out)}, гостей: ${view.guests}.`;
}

/** What the customer did goes to the receptionists of the booking's hotel (and of the old one after a move). */
export async function notifyDesk(deps: Deps, view: BookingView, kind: string, title: string, previousHotelId?: number) {
  const hotels = previousHotelId && previousHotelId !== view.hotel_id ? [view.hotel_id, previousHotelId] : [view.hotel_id];
  const desk = (await Promise.all(hotels.map((hotelId) => deskOf(deps, hotelId)))).flat();
  const guest = view.customer_id
    ? `${view.customer_first_name} ${view.customer_last_name}, ${view.customer_phone ?? 'телефон не вказано'}`
    : (view.visitor_name ?? '');
  await notifyUsers(deps, desk, { kind, bookingId: view.id, title, body: `${describe(view)} Гість: ${guest}.` });
}

/** What the hotel did goes to the customer: in the app and by e-mail (a visitor without an account gets a letter). */
export async function notifyGuest(deps: Deps, view: BookingView, kind: string, title: string, extra = '') {
  const message: NotificationMessage = { kind, bookingId: view.id, title, body: `${describe(view)}${extra ? ` ${extra}` : ''}` };
  if (view.customer_id !== null) await notifyUsers(deps, [view.customer_id], message);
  else if (view.visitor_email) await sendLetter(deps, view.visitor_email, message);
}
