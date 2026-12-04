import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { BookingChange } from '../../core/booking-schema.ts';
import { Problem } from '../../core/errors.ts';
import { HttpStatus } from '../../core/http-status.ts';
import { RoomOfferPage } from '../../core/offer-schema.ts';
import { readPrincipal, requirePrincipal, requireRole, Role } from '../../core/security.ts';
import {
  DeskBooking,
  DeskBookingCreate,
  DeskBookingPage,
  DeskBookingParams,
  DeskBookingQuery,
  DeskHotelList,
  DeskRoomsQuery,
  Rejection,
} from './schemas.ts';
import {
  answerBooking,
  cancelDeskBooking,
  changeDeskBooking,
  createDeskBooking,
  DeskAnswer,
  getDeskBooking,
  listDeskBookings,
  listDeskHotels,
  listDeskRoomsForChange,
  type DeskScope,
} from './service.ts';

/** The feature's paths, the contract's in Fastify's form (BE-CQ-19). */
enum DeskRoute {
  Hotels = '/desk/hotels',
  List = '/desk/bookings',
  Item = '/desk/bookings/:bookingId',
  Confirm = '/desk/bookings/:bookingId/confirm',
  RequestCall = '/desk/bookings/:bookingId/request-call',
  Reject = '/desk/bookings/:bookingId/reject',
  Rooms = '/desk/bookings/:bookingId/available-rooms',
  Cancel = '/desk/bookings/:bookingId/cancel',
}

/** The front desk's operations: a session, and the role RECEPTIONIST (BKG-AUTH-001). */
const RECEPTIONIST_ONLY = [requirePrincipal, requireRole(Role.Receptionist)];

/** A booking's change of state without a body (confirm, ask to call, cancel): the booking, or why not. */
const TRANSITION_SCHEMA = {
  params: DeskBookingParams,
  response: { 200: DeskBooking, 401: Problem, 403: Problem, 404: Problem, 409: Problem },
};

/** Who asks for which booking of the path. */
function readScope(
  app: FastifyInstance,
  request: FastifyRequest & { params: DeskBookingParams }
): DeskScope {
  return {
    deps: app.deps,
    principal: readPrincipal(request),
    bookingId: request.params.bookingId,
  };
}

export async function registerDeskRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();

  api.get(
    DeskRoute.Hotels,
    {
      preHandler: RECEPTIONIST_ONLY,
      schema: { response: { 200: DeskHotelList, 401: Problem, 403: Problem } },
    },
    async request => listDeskHotels(app.deps, readPrincipal(request))
  );

  api.get(
    DeskRoute.List,
    {
      preHandler: RECEPTIONIST_ONLY,
      schema: {
        querystring: DeskBookingQuery,
        response: {
          200: DeskBookingPage,
          401: Problem,
          403: Problem,
          404: Problem,
          422: Problem,
        },
      },
    },
    async request => listDeskBookings(app.deps, readPrincipal(request), request.query)
  );

  api.post(
    DeskRoute.List,
    {
      preHandler: RECEPTIONIST_ONLY,
      schema: {
        body: DeskBookingCreate,
        response: {
          201: DeskBooking,
          401: Problem,
          403: Problem,
          404: Problem,
          409: Problem,
          422: Problem,
        },
      },
    },
    async (request, reply) =>
      reply
        .code(HttpStatus.Created)
        .send(await createDeskBooking(app.deps, readPrincipal(request), request.body))
  );

  api.get(
    DeskRoute.Item,
    {
      preHandler: RECEPTIONIST_ONLY,
      schema: {
        params: DeskBookingParams,
        response: { 200: DeskBooking, 401: Problem, 403: Problem, 404: Problem },
      },
    },
    async request => getDeskBooking(app.deps, readPrincipal(request), request.params.bookingId)
  );

  api.put(
    DeskRoute.Item,
    {
      preHandler: RECEPTIONIST_ONLY,
      schema: {
        params: DeskBookingParams,
        body: BookingChange,
        response: {
          200: DeskBooking,
          401: Problem,
          403: Problem,
          404: Problem,
          409: Problem,
          422: Problem,
        },
      },
    },
    async request => changeDeskBooking(readScope(app, request), request.body)
  );

  api.get(
    DeskRoute.Rooms,
    {
      preHandler: RECEPTIONIST_ONLY,
      schema: {
        params: DeskBookingParams,
        querystring: DeskRoomsQuery,
        response: { 200: RoomOfferPage, 401: Problem, 403: Problem, 404: Problem, 422: Problem },
      },
    },
    async request => listDeskRoomsForChange(readScope(app, request), request.query)
  );

  api.post(
    DeskRoute.Cancel,
    { preHandler: RECEPTIONIST_ONLY, schema: TRANSITION_SCHEMA },
    async request => cancelDeskBooking(readScope(app, request))
  );

  const answers = [
    { path: DeskRoute.Confirm, answer: DeskAnswer.Confirm },
    { path: DeskRoute.RequestCall, answer: DeskAnswer.RequestCall },
  ];
  for (const { path, answer } of answers) {
    api.post(path, { preHandler: RECEPTIONIST_ONLY, schema: TRANSITION_SCHEMA }, async request =>
      answerBooking({
        deps: app.deps,
        principal: readPrincipal(request),
        bookingId: request.params.bookingId,
        answer,
      })
    );
  }

  api.post(
    DeskRoute.Reject,
    {
      preHandler: RECEPTIONIST_ONLY,
      schema: {
        params: DeskBookingParams,
        body: Rejection,
        response: {
          200: DeskBooking,
          401: Problem,
          403: Problem,
          404: Problem,
          409: Problem,
          422: Problem,
        },
      },
    },
    async request =>
      answerBooking({
        deps: app.deps,
        principal: readPrincipal(request),
        bookingId: request.params.bookingId,
        answer: DeskAnswer.Reject,
        reason: request.body.reason,
      })
  );
}
