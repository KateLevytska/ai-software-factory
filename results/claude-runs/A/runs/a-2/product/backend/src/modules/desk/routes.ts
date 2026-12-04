import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import { sql } from 'kysely';
import { BOOKING_STATUS, Email, Guests, IdParams, IsoDate, Page, Phone } from '../../core/schemas.ts';
import { requireReceptionist } from '../../core/auth.ts';
import { AppError, invalid } from '../../core/errors.ts';
import { todayIn } from '../../core/dates.ts';
import { normalizeEmail, normalizePhone } from '../../core/validation.ts';
import { PRODUCT_CONFIG } from '../../core/product.ts';
import { bookingViews, presentBooking } from '../bookings/view.ts';
import { changeBooking, createBooking, loadOr404, notifyGuest, transition } from '../bookings/service.ts';
import { searchRooms } from '../catalog/queries.ts';

const Stay = {
  roomId: Type.Integer({ minimum: 1 }),
  checkIn: IsoDate,
  checkOut: IsoDate,
  guests: Guests,
};

const DeskBooking = Type.Object({
  ...Stay,
  customerEmail: Type.Optional(Email),
  visitor: Type.Optional(
    Type.Object({
      name: Type.String({ minLength: 1, maxLength: 120 }),
      phone: Phone,
      email: Type.Optional(Type.Union([Email, Type.Null()])),
    }),
  ),
});

const DeskQuery = Type.Object({
  from: Type.Optional(IsoDate),
  to: Type.Optional(IsoDate),
  roomId: Type.Optional(Type.Integer({ minimum: 1 })),
  status: Type.Optional(BOOKING_STATUS),
  guest: Type.Optional(Type.String({ maxLength: 100 })),
  page: Type.Optional(Page),
});

const Rejection = Type.Object({
  reason: Type.String({ maxLength: PRODUCT_CONFIG.fields.rejectionReasonMax }),
});

const notAllowed = () => new AppError(409, 'ACTION_NOT_ALLOWED', 'Цю дію не можна виконати для бронювання в поточному стані');

/** The front desk: the bookings of the receptionist's hotel. */
export const deskRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const deps = app.deps;
  const { db, clock } = deps;

  app.get('/hotel', async (request) => {
    const receptionist = requireReceptionist(request);
    const hotel = await db.selectFrom('hotels').selectAll().where('id', '=', receptionist.hotel_id).executeTakeFirstOrThrow();
    return {
      id: hotel.id,
      name: hotel.name,
      city: hotel.city,
      timeZone: hotel.time_zone,
      today: todayIn(hotel.time_zone, clock()),
    };
  });

  app.get('/rooms', async (request) => {
    const receptionist = requireReceptionist(request);
    return searchRooms(db, { hotelId: receptionist.hotel_id, guests: 1, includeInactive: true });
  });

  app.get('/bookings', { schema: { querystring: DeskQuery } }, async (request) => {
    const receptionist = requireReceptionist(request);
    const { from, to, roomId, status, guest, page = 1 } = request.query;
    const pageSize = PRODUCT_CONFIG.domain.pages.bookings;
    let query = bookingViews(db).where('b.hotel_id', '=', receptionist.hotel_id);
    // A booking matches a period when one of its nights falls inside it.
    if (from) query = query.where('b.check_out', '>', from);
    if (to) query = query.where('b.check_in', '<=', to);
    if (roomId) query = query.where('b.room_id', '=', roomId);
    if (status) query = query.where('b.status', '=', status);
    if (guest?.trim()) {
      const pattern = `%${guest.trim().replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
      query = query.where(
        sql<boolean>`concat_ws(' ', c.first_name, c.last_name, c.email, c.phone, b.visitor_name, b.visitor_phone, b.visitor_email) ILIKE ${pattern}`,
      );
    }
    const total = await db
      .selectFrom(query.as('filtered'))
      .select((eb) => eb.fn.countAll<number>().as('count'))
      .executeTakeFirstOrThrow();
    const views = await query
      .orderBy('b.check_in')
      .orderBy('b.id')
      .limit(pageSize)
      .offset((page - 1) * pageSize)
      .execute();
    return {
      items: views.map((view) => presentBooking(view, clock(), 'receptionist')),
      total: Number(total.count),
      page,
      pageSize,
    };
  });

  const ownBooking = async (receptionistHotel: number, id: number) =>
    loadOr404(db, id, (booking) => booking.hotel_id === receptionistHotel);

  app.get('/bookings/:id', { schema: { params: IdParams } }, async (request) => {
    const receptionist = requireReceptionist(request);
    return presentBooking(await ownBooking(receptionist.hotel_id, request.params.id), clock(), 'receptionist');
  });

  /** A booking made at the desk, for a customer with an account or for a visitor (e.g. one who called). */
  app.post('/bookings', { schema: { body: DeskBooking } }, async (request, reply) => {
    const receptionist = requireReceptionist(request);
    const { customerEmail, visitor, ...stay } = request.body;
    if (Boolean(customerEmail) === Boolean(visitor)) {
      throw invalid({ customerEmail: 'Вкажіть e-mail клієнта з обліковим записом або дані гостя без облікового запису' });
    }
    let bookingFor: Parameters<typeof createBooking>[3];
    if (customerEmail) {
      const customer = await db
        .selectFrom('users')
        .select(['id', 'status'])
        .where('email', '=', normalizeEmail(customerEmail))
        .where('role', '=', 'customer')
        .executeTakeFirst();
      if (!customer || customer.status !== 'active') {
        throw invalid({
          customerEmail:
            'Клієнта з таким e-mail не знайдено. Перевірте адресу або оформіть бронювання для гостя без облікового запису',
        });
      }
      bookingFor = { customerId: customer.id };
    } else {
      bookingFor = {
        visitor: {
          name: visitor!.name.trim(),
          phone: normalizePhone(visitor!.phone),
          email: visitor!.email ? normalizeEmail(visitor!.email) : null,
        },
      };
    }
    const view = await createBooking(deps, receptionist, stay, bookingFor, 'confirmed', { hotelId: receptionist.hotel_id });
    await notifyGuest(deps, view, 'booking_created_by_hotel', 'Готель оформив для вас бронювання');
    return reply.status(201).send(presentBooking(view, clock(), 'receptionist'));
  });

  app.post('/bookings/:id/confirm', { schema: { params: IdParams } }, async (request) => {
    const receptionist = requireReceptionist(request);
    const view = await ownBooking(receptionist.hotel_id, request.params.id);
    if (!presentBooking(view, clock(), 'receptionist').actions.canConfirm) throw notAllowed();
    const updated = await transition(deps, receptionist, view, ['pending', 'call_requested'], 'confirmed', 'confirmed');
    await notifyGuest(deps, updated, 'booking_confirmed', 'Бронювання підтверджено');
    return presentBooking(updated, clock(), 'receptionist');
  });

  app.post('/bookings/:id/request-call', { schema: { params: IdParams } }, async (request) => {
    const receptionist = requireReceptionist(request);
    const view = await ownBooking(receptionist.hotel_id, request.params.id);
    if (!presentBooking(view, clock(), 'receptionist').actions.canRequestCall) throw notAllowed();
    const updated = await transition(deps, receptionist, view, ['pending'], 'call_requested', 'call_requested');
    await notifyGuest(
      deps,
      updated,
      'booking_call_requested',
      'Готель просить про дзвінок',
      'Готелю потрібно уточнити деталі бронювання телефоном: очікуйте дзвінка або зателефонуйте до готелю.',
    );
    return presentBooking(updated, clock(), 'receptionist');
  });

  app.post('/bookings/:id/reject', { schema: { params: IdParams, body: Rejection } }, async (request) => {
    const receptionist = requireReceptionist(request);
    const reason = request.body.reason.trim();
    if (!reason) throw invalid({ reason: 'Напишіть причину відхилення: її побачить гість' });
    const view = await ownBooking(receptionist.hotel_id, request.params.id);
    if (!presentBooking(view, clock(), 'receptionist').actions.canReject) throw notAllowed();
    const updated = await transition(deps, receptionist, view, ['pending', 'call_requested'], 'rejected', 'rejected', reason);
    await notifyGuest(deps, updated, 'booking_rejected', 'Бронювання відхилено', `Причина: ${reason}`);
    return presentBooking(updated, clock(), 'receptionist');
  });

  app.post('/bookings/:id/cancel', { schema: { params: IdParams } }, async (request) => {
    const receptionist = requireReceptionist(request);
    const view = await ownBooking(receptionist.hotel_id, request.params.id);
    if (!presentBooking(view, clock(), 'receptionist').actions.canCancel) throw notAllowed();
    const updated = await transition(deps, receptionist, view, ['confirmed', 'call_requested'], 'cancelled', 'cancelled');
    await notifyGuest(deps, updated, 'booking_cancelled_by_hotel', 'Готель скасував бронювання');
    return presentBooking(updated, clock(), 'receptionist');
  });

  /** A change at the desk: the hotel stays the same, and the booking stays confirmed. */
  app.patch('/bookings/:id', { schema: { params: IdParams, body: Type.Object(Stay) } }, async (request) => {
    const receptionist = requireReceptionist(request);
    const view = await ownBooking(receptionist.hotel_id, request.params.id);
    if (!presentBooking(view, clock(), 'receptionist').actions.canChange) throw notAllowed();
    const updated = await changeBooking(deps, receptionist, view, request.body, 'confirmed', { hotelId: receptionist.hotel_id });
    await notifyGuest(deps, updated, 'booking_changed_by_hotel', 'Готель змінив бронювання');
    return presentBooking(updated, clock(), 'receptionist');
  });
};
