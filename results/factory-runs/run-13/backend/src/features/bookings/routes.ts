import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { BookingChange } from '../../core/booking-schema.ts';
import { HttpStatus } from '../../core/http-status.ts';
import { readPrincipal, requirePrincipal, requireRole, Role } from '../../core/security.ts';
import { HotelOptionPage, RoomOfferPage } from '../../core/offer-schema.ts';
import {
  Booking,
  BookingCreate,
  BookingListQuery,
  BookingPage,
  BookingParams,
  HotelsForChangeQuery,
  Review,
  ReviewCreate,
  RoomsForChangeQuery,
} from './schemas.ts';
import {
  cancelBooking,
  changeBooking,
  createBooking,
  getBooking,
  listBookings,
  listHotelsForChange,
  listRoomsForChange,
  reviewStay,
  type BookingScope,
} from './service.ts';

/** The feature's paths, the contract's in Fastify's form (BE-CQ-19). */
enum BookingRoute {
  List = '/bookings',
  Item = '/bookings/:bookingId',
  Stay = '/bookings/:bookingId/review',
  Hotels = '/bookings/:bookingId/available-hotels',
  Rooms = '/bookings/:bookingId/available-rooms',
  Cancel = '/bookings/:bookingId/cancel',
}

/** The customer's operations: a session, and the role CUSTOMER (BKG-AUTH-001). */
const CUSTOMER_ONLY = [requirePrincipal, requireRole(Role.Customer)];

/** Who asks for which booking of the path. */
function readScope(
  app: FastifyInstance,
  request: FastifyRequest & { params: BookingParams }
): BookingScope {
  return {
    deps: app.deps,
    principal: readPrincipal(request),
    bookingId: request.params.bookingId,
  };
}

export async function registerBookingRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();

  api.post(
    BookingRoute.List,
    {
      preHandler: CUSTOMER_ONLY,
      schema: {
        body: BookingCreate,
        response: {
          201: Booking,
          401: Problem,
          403: Problem,
          404: Problem,
          409: Problem,
          422: Problem,
        },
      },
    },
    async (request, reply) => {
      const booking = await createBooking(app.deps, readPrincipal(request), request.body);
      return reply.code(HttpStatus.Created).send(booking);
    }
  );

  api.get(
    BookingRoute.List,
    {
      preHandler: CUSTOMER_ONLY,
      schema: {
        querystring: BookingListQuery,
        response: { 200: BookingPage, 401: Problem, 403: Problem, 422: Problem },
      },
    },
    async request => listBookings(app.deps, readPrincipal(request), request.query)
  );

  api.get(
    BookingRoute.Item,
    {
      preHandler: CUSTOMER_ONLY,
      schema: {
        params: BookingParams,
        response: { 200: Booking, 401: Problem, 403: Problem, 404: Problem },
      },
    },
    async request => getBooking(app.deps, readPrincipal(request), request.params.bookingId)
  );

  api.put(
    BookingRoute.Item,
    {
      preHandler: CUSTOMER_ONLY,
      schema: {
        params: BookingParams,
        body: BookingChange,
        response: {
          200: Booking,
          401: Problem,
          403: Problem,
          404: Problem,
          409: Problem,
          422: Problem,
        },
      },
    },
    async request => changeBooking(readScope(app, request), request.body)
  );

  api.post(
    BookingRoute.Stay,
    {
      preHandler: CUSTOMER_ONLY,
      schema: {
        params: BookingParams,
        body: ReviewCreate,
        response: {
          201: Review,
          401: Problem,
          403: Problem,
          404: Problem,
          409: Problem,
          422: Problem,
        },
      },
    },
    async (request, reply) => {
      const review = await reviewStay(app.deps, readPrincipal(request), {
        bookingId: request.params.bookingId,
        input: request.body,
      });
      return reply.code(HttpStatus.Created).send(review);
    }
  );

  api.get(
    BookingRoute.Hotels,
    {
      preHandler: CUSTOMER_ONLY,
      schema: {
        params: BookingParams,
        querystring: HotelsForChangeQuery,
        response: { 200: HotelOptionPage, 401: Problem, 403: Problem, 404: Problem, 422: Problem },
      },
    },
    async request => listHotelsForChange(readScope(app, request), request.query)
  );

  api.get(
    BookingRoute.Rooms,
    {
      preHandler: CUSTOMER_ONLY,
      schema: {
        params: BookingParams,
        querystring: RoomsForChangeQuery,
        response: { 200: RoomOfferPage, 401: Problem, 403: Problem, 404: Problem, 422: Problem },
      },
    },
    async request => listRoomsForChange(readScope(app, request), request.query)
  );

  api.post(
    BookingRoute.Cancel,
    {
      preHandler: CUSTOMER_ONLY,
      schema: {
        params: BookingParams,
        response: { 200: Booking, 401: Problem, 403: Problem, 404: Problem, 409: Problem },
      },
    },
    async request => cancelBooking(readScope(app, request))
  );
}
