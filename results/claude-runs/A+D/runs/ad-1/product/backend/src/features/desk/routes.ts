// HTTP of the front desk: receptionists only, within their hotels (BKG-DESK-001, BKG-AUTH-001).
import { sendCreated } from '../../core/replies.ts';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { Problem, DENIED_RESPONSES } from '../../core/errors.ts';
import { readPrincipal, Role, allowRoles } from '../../core/security.ts';
import { IdParams, StayInput } from '../../core/validation.ts';
import { Decision } from '../bookings/service.ts';
import {
  DeskBooking,
  DeskBookingInput,
  DeskBookingPage,
  DeskQuery,
  DeskRoomOffers,
  DeskRoomOptionsQuery,
  DeskRooms,
  DeskRoomsQuery,
  DeskStayQuery,
  RejectInput,
} from './schemas.ts';
import {
  cancelDeskBooking,
  changeDeskBooking,
  createDeskBooking,
  decideDeskBooking,
  listDesk,
  listDeskChangeRooms,
  listDeskRoomOffers,
  listDeskRooms,
  readDeskBooking,
} from './service.ts';

enum DeskRoute {
  Bookings = '/desk/bookings',
  Booking = '/desk/bookings/:id',
  Confirm = '/desk/bookings/:id/confirm',
  RequestCall = '/desk/bookings/:id/request-call',
  Reject = '/desk/bookings/:id/reject',
  Cancel = '/desk/bookings/:id/cancel',
  BookingRoomOptions = '/desk/bookings/:id/room-options',
  Rooms = '/desk/rooms',
  RoomOptions = '/desk/room-options',
}

const STAFF = allowRoles(Role.Receptionist);
const DESK = { tags: ['desk'], security: [{ bearer: [] }] };
const ACTION = { 200: DeskBooking, ...DENIED_RESPONSES, 404: Problem, 409: Problem };

type IdRequest = FastifyRequest<{ Params: IdParams }>;

function registerDecisionRoutes(app: FastifyInstance): void {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  const decide = (decision: Decision) => async (request: IdRequest) =>
    decideDeskBooking(app.deps, {
      principal: readPrincipal(request),
      id: request.params.id,
      decision,
    });
  api.post(
    DeskRoute.Confirm,
    { ...STAFF, schema: { ...DESK, params: IdParams, response: ACTION } },
    decide(Decision.Confirm)
  );
  api.post(
    DeskRoute.RequestCall,
    { ...STAFF, schema: { ...DESK, params: IdParams, response: ACTION } },
    decide(Decision.RequestCall)
  );
  api.post(
    DeskRoute.Reject,
    {
      ...STAFF,
      schema: {
        ...DESK,
        params: IdParams,
        body: RejectInput,
        response: { ...ACTION, 422: Problem },
      },
    },
    async request =>
      decideDeskBooking(app.deps, {
        principal: readPrincipal(request),
        id: request.params.id,
        decision: Decision.Reject,
        reason: request.body.reason,
      })
  );
  api.post(
    DeskRoute.Cancel,
    { ...STAFF, schema: { ...DESK, params: IdParams, response: ACTION } },
    async request => cancelDeskBooking(app.deps, readPrincipal(request), request.params.id)
  );
  api.put(
    DeskRoute.Booking,
    {
      ...STAFF,
      schema: { ...DESK, params: IdParams, body: StayInput, response: { ...ACTION, 422: Problem } },
    },
    async request =>
      changeDeskBooking(app.deps, {
        principal: readPrincipal(request),
        id: request.params.id,
        input: request.body,
      })
  );
}

function registerRoomRoutes(app: FastifyInstance): void {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  api.get(
    DeskRoute.Rooms,
    {
      ...STAFF,
      schema: {
        ...DESK,
        querystring: DeskRoomsQuery,
        response: { 200: DeskRooms, ...DENIED_RESPONSES, 404: Problem, 422: Problem },
      },
    },
    async request => listDeskRooms(app.deps, readPrincipal(request), request.query.hotelId)
  );
  api.get(
    DeskRoute.RoomOptions,
    {
      ...STAFF,
      schema: {
        ...DESK,
        querystring: DeskRoomOptionsQuery,
        response: { 200: DeskRoomOffers, ...DENIED_RESPONSES, 404: Problem, 422: Problem },
      },
    },
    async request => ({
      items: await listDeskRoomOffers(app.deps, readPrincipal(request), request.query),
    })
  );
  api.get(
    DeskRoute.BookingRoomOptions,
    {
      ...STAFF,
      schema: {
        ...DESK,
        params: IdParams,
        querystring: DeskStayQuery,
        response: { 200: DeskRoomOffers, ...DENIED_RESPONSES, 404: Problem, 422: Problem },
      },
    },
    async request => ({
      items: await listDeskChangeRooms(app.deps, {
        principal: readPrincipal(request),
        id: request.params.id,
        query: request.query,
      }),
    })
  );
}

export async function registerDeskRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  api.get(
    DeskRoute.Bookings,
    {
      ...STAFF,
      schema: {
        ...DESK,
        querystring: DeskQuery,
        response: { 200: DeskBookingPage, ...DENIED_RESPONSES, 404: Problem, 422: Problem },
      },
    },
    async request => listDesk(app.deps, readPrincipal(request), request.query)
  );
  api.get(
    DeskRoute.Booking,
    {
      ...STAFF,
      schema: {
        ...DESK,
        params: IdParams,
        response: { 200: DeskBooking, ...DENIED_RESPONSES, 404: Problem },
      },
    },
    async request => readDeskBooking(app.deps, readPrincipal(request), request.params.id)
  );
  api.post(
    DeskRoute.Bookings,
    {
      ...STAFF,
      schema: {
        ...DESK,
        body: DeskBookingInput,
        response: {
          201: DeskBooking,
          ...DENIED_RESPONSES,
          404: Problem,
          409: Problem,
          422: Problem,
        },
      },
    },
    async (request, reply) =>
      sendCreated(reply, await createDeskBooking(app.deps, readPrincipal(request), request.body))
  );
  registerDecisionRoutes(app);
  registerRoomRoutes(app);
}
