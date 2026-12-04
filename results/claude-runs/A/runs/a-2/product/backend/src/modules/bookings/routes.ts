import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import { Guests, IdParams, IsoDate, Phone } from '../../core/schemas.ts';
import { requireRole } from '../../core/auth.ts';
import { AppError, invalid } from '../../core/errors.ts';
import { normalizePhone } from '../../core/validation.ts';
import { PRODUCT_CONFIG } from '../../core/product.ts';
import { bookingViews, presentBooking } from './view.ts';
import { changeBooking, createBooking, loadOr404, notifyDesk, transition } from './service.ts';

const Stay = {
  roomId: Type.Integer({ minimum: 1 }),
  checkIn: IsoDate,
  checkOut: IsoDate,
  guests: Guests,
};
const NewBooking = Type.Object({ ...Stay, phone: Type.Optional(Phone) });
const BookingChange = Type.Object(Stay);
const Review = Type.Object({
  stars: Type.Optional(
    Type.Union([
      Type.Integer({ minimum: PRODUCT_CONFIG.fields.ratingMin, maximum: PRODUCT_CONFIG.fields.ratingMax }),
      Type.Null(),
    ]),
  ),
  comment: Type.Optional(Type.Union([Type.String({ maxLength: PRODUCT_CONFIG.fields.reviewCommentMax }), Type.Null()])),
});

const lateForChange = () =>
  new AppError(
    409,
    'CHANGE_WINDOW_CLOSED',
    `Змінити або скасувати бронювання можна не пізніше ніж за ${PRODUCT_CONFIG.domain.stay.changeWindowHours} год до заїзду. Зверніться до готелю`,
  );

/** A customer's own bookings. */
export const bookingRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const deps = app.deps;
  const { db, clock } = deps;

  app.get('/', async (request) => {
    const customer = requireRole(request, 'customer');
    const views = await bookingViews(db).where('b.customer_id', '=', customer.id).orderBy('b.check_in', 'desc').execute();
    return views.map((view) => presentBooking(view, clock(), 'customer'));
  });

  app.get('/:id', { schema: { params: IdParams } }, async (request) => {
    const customer = requireRole(request, 'customer');
    const view = await loadOr404(db, request.params.id, (booking) => booking.customer_id === customer.id);
    return presentBooking(view, clock(), 'customer');
  });

  app.post('/', { schema: { body: NewBooking } }, async (request, reply) => {
    let customer = requireRole(request, 'customer');
    const { phone, ...stay } = request.body;
    // The hotel needs a phone to reach the guest: one without a phone in the profile gives it now.
    if (phone) {
      customer = await db
        .updateTable('users')
        .set({ phone: normalizePhone(phone) })
        .where('id', '=', customer.id)
        .returningAll()
        .executeTakeFirstOrThrow();
    } else if (!customer.phone) {
      throw invalid({ phone: 'Вкажіть телефон, щоб готель міг з вами зв’язатися' });
    }
    const view = await createBooking(deps, customer, stay, { customerId: customer.id }, 'pending');
    await notifyDesk(deps, view, 'booking_created', 'Нове бронювання чекає підтвердження');
    return reply.status(201).send(presentBooking(view, clock(), 'customer'));
  });

  app.patch('/:id', { schema: { params: IdParams, body: BookingChange } }, async (request) => {
    const customer = requireRole(request, 'customer');
    const view = await loadOr404(db, request.params.id, (booking) => booking.customer_id === customer.id);
    if (!presentBooking(view, clock(), 'customer').actions.canChange) throw lateForChange();
    // A change waits for the hotel's confirmation again.
    const changed = await changeBooking(deps, customer, view, request.body, 'pending');
    await notifyDesk(deps, changed, 'booking_changed', 'Гість змінив бронювання: потрібне підтвердження', view.hotel_id);
    return presentBooking(changed, clock(), 'customer');
  });

  app.post('/:id/cancel', { schema: { params: IdParams } }, async (request) => {
    const customer = requireRole(request, 'customer');
    const view = await loadOr404(db, request.params.id, (booking) => booking.customer_id === customer.id);
    if (!presentBooking(view, clock(), 'customer').actions.canCancel) throw lateForChange();
    const cancelled = await transition(
      deps,
      customer,
      view,
      ['pending', 'confirmed', 'call_requested'],
      'cancelled',
      'cancelled',
    );
    await notifyDesk(deps, cancelled, 'booking_cancelled', 'Гість скасував бронювання');
    return presentBooking(cancelled, clock(), 'customer');
  });

  app.post('/:id/review', { schema: { params: IdParams, body: Review } }, async (request, reply) => {
    const customer = requireRole(request, 'customer');
    const view = await loadOr404(db, request.params.id, (booking) => booking.customer_id === customer.id);
    const comment = request.body.comment?.trim() || null;
    const stars = request.body.stars ?? null;
    if (view.review_id !== null) {
      throw new AppError(409, 'REVIEW_EXISTS', 'Ви вже залишили відгук про це проживання. Відгук не можна змінити');
    }
    if (!presentBooking(view, clock(), 'customer').actions.canReview) {
      throw new AppError(409, 'REVIEW_NOT_ALLOWED', 'Відгук можна залишити після виїзду з підтвердженого бронювання');
    }
    if (stars === null && comment === null) {
      throw invalid({ stars: 'Поставте оцінку або напишіть коментар' });
    }
    try {
      await db
        .insertInto('reviews')
        .values({ booking_id: view.id, hotel_id: view.hotel_id, customer_id: customer.id, stars, comment })
        .execute();
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new AppError(409, 'REVIEW_EXISTS', 'Ви вже залишили відгук про це проживання. Відгук не можна змінити');
      }
      throw error;
    }
    const updated = await loadOr404(db, view.id, () => true);
    return reply.status(201).send(presentBooking(updated, clock(), 'customer'));
  });
};
