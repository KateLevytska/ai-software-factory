// HTTP of a customer's bookings (BKG-LC-001/002, BKG-AUTH-001, BKG-REV-001): customers only.
import { sendCreated } from '../../core/replies.ts';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { Problem, DENIED_RESPONSES } from '../../core/errors.ts';
import { readPrincipal, Role, allowRoles } from '../../core/security.ts';
import { IdParams, StayInput } from '../../core/validation.ts';
import {
  Booking,
  BookingInput,
  BookingPage,
  BookingsQuery,
  HotelChoices,
  HotelChoicesQuery,
  Review,
  ReviewInput,
  RoomChoices,
  RoomChoicesQuery,
} from './schemas.ts';
import {
  bookRoom,
  cancelBooking,
  changeBooking,
  listChangeHotels,
  listChangeRooms,
  listMyBookings,
  readMyBooking,
  reviewBooking,
} from './service.ts';

enum BookingRoute {
  Bookings = '/bookings',
  Item = '/bookings/:id',
  Cancel = '/bookings/:id/cancel',
  Reviews = '/bookings/:id/review',
  HotelOptions = '/bookings/:id/hotel-options',
  RoomOptions = '/bookings/:id/room-options',
}

const CUSTOMER = allowRoles(Role.Customer);
const BOOKINGS = { tags: ['bookings'], security: [{ bearer: [] }] };

function registerChangeRoutes(app: FastifyInstance): void {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  api.put(
    BookingRoute.Item,
    {
      ...CUSTOMER,
      schema: {
        ...BOOKINGS,
        params: IdParams,
        body: StayInput,
        response: { 200: Booking, ...DENIED_RESPONSES, 404: Problem, 409: Problem, 422: Problem },
      },
    },
    async request => {
      const principal = readPrincipal(request);
      const actor = { id: principal.id };
      await changeBooking(app.deps, { actor, id: request.params.id, input: request.body });
      return readMyBooking(app.deps, principal, request.params.id);
    }
  );
  api.post(
    BookingRoute.Cancel,
    {
      ...CUSTOMER,
      schema: {
        ...BOOKINGS,
        params: IdParams,
        response: { 200: Booking, ...DENIED_RESPONSES, 404: Problem, 409: Problem },
      },
    },
    async request => {
      const principal = readPrincipal(request);
      await cancelBooking(app.deps, { actor: { id: principal.id }, id: request.params.id });
      return readMyBooking(app.deps, principal, request.params.id);
    }
  );
  api.get(
    BookingRoute.HotelOptions,
    {
      ...CUSTOMER,
      schema: {
        ...BOOKINGS,
        params: IdParams,
        querystring: HotelChoicesQuery,
        response: { 200: HotelChoices, ...DENIED_RESPONSES, 404: Problem, 422: Problem },
      },
    },
    async request => ({
      items: await listChangeHotels(app.deps, {
        principal: readPrincipal(request),
        id: request.params.id,
        query: request.query,
      }),
    })
  );
  api.get(
    BookingRoute.RoomOptions,
    {
      ...CUSTOMER,
      schema: {
        ...BOOKINGS,
        params: IdParams,
        querystring: RoomChoicesQuery,
        response: { 200: RoomChoices, ...DENIED_RESPONSES, 404: Problem, 422: Problem },
      },
    },
    async request => ({
      items: await listChangeRooms(app.deps, {
        actor: { id: readPrincipal(request).id },
        id: request.params.id,
        query: request.query,
      }),
    })
  );
}

export async function registerBookingRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  api.post(
    BookingRoute.Bookings,
    {
      ...CUSTOMER,
      schema: {
        ...BOOKINGS,
        body: BookingInput,
        response: { 201: Booking, ...DENIED_RESPONSES, 404: Problem, 409: Problem, 422: Problem },
      },
    },
    async (request, reply) =>
      sendCreated(reply, await bookRoom(app.deps, readPrincipal(request), request.body))
  );
  api.get(
    BookingRoute.Bookings,
    {
      ...CUSTOMER,
      schema: {
        ...BOOKINGS,
        querystring: BookingsQuery,
        response: { 200: BookingPage, ...DENIED_RESPONSES, 422: Problem },
      },
    },
    async request => listMyBookings(app.deps, readPrincipal(request), request.query)
  );
  api.get(
    BookingRoute.Item,
    {
      ...CUSTOMER,
      schema: {
        ...BOOKINGS,
        params: IdParams,
        response: { 200: Booking, ...DENIED_RESPONSES, 404: Problem },
      },
    },
    async request => readMyBooking(app.deps, readPrincipal(request), request.params.id)
  );
  api.post(
    BookingRoute.Reviews,
    {
      ...CUSTOMER,
      schema: {
        ...BOOKINGS,
        params: IdParams,
        body: ReviewInput,
        response: { 201: Review, ...DENIED_RESPONSES, 404: Problem, 409: Problem, 422: Problem },
      },
    },
    async (request, reply) => {
      const review = await reviewBooking(app.deps, {
        principal: readPrincipal(request),
        id: request.params.id,
        input: request.body,
      });
      return sendCreated(reply, review);
    }
  );
  registerChangeRoutes(app);
}
