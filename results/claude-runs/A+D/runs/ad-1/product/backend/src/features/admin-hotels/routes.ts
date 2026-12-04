// HTTP of the admin's hotels and rooms: admins only (BKG-RES-003).
import { sendCreated, sendNoContent } from '../../core/replies.ts';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../../core/deps.ts';
import { Problem, DENIED_RESPONSES } from '../../core/errors.ts';
import { Role, allowRoles } from '../../core/security.ts';
import { IdParams } from '../../core/validation.ts';
import {
  AdminHotel,
  AdminHotels,
  AdminRoom,
  AdminRooms,
  HotelInput,
  RoomInput,
} from './schemas.ts';
import {
  changeRoom,
  createRoom,
  deleteHotel,
  deleteRoom,
  listAdminHotels,
  listAdminRooms,
  readAdminHotel,
  readAdminRoom,
  saveHotel,
} from './service.ts';

enum AdminHotelRoute {
  Hotels = '/admin/hotels',
  Hotel = '/admin/hotels/:id',
  HotelRooms = '/admin/hotels/:id/rooms',
  Room = '/admin/rooms/:id',
}

const ADMIN = allowRoles(Role.Admin);
const TAGS = { tags: ['admin'], security: [{ bearer: [] }] };

/** A DELETE of a record: 204, or 409 while a booking not yet over holds it (BKG-RES-003). */
function registerDeletion(
  app: FastifyInstance,
  deletion: { route: AdminHotelRoute; remove: (deps: Deps, id: string) => Promise<void> }
): void {
  app.withTypeProvider<TypeBoxTypeProvider>().delete(
    deletion.route,
    {
      ...ADMIN,
      schema: {
        ...TAGS,
        params: IdParams,
        response: { 204: {}, ...DENIED_RESPONSES, 404: Problem, 409: Problem },
      },
    },
    async (request, reply) => {
      await deletion.remove(app.deps, request.params.id);
      return sendNoContent(reply);
    }
  );
}

function registerRoomRoutes(app: FastifyInstance): void {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  api.get(
    AdminHotelRoute.HotelRooms,
    {
      ...ADMIN,
      schema: {
        ...TAGS,
        params: IdParams,
        response: { 200: AdminRooms, ...DENIED_RESPONSES, 404: Problem },
      },
    },
    async request => ({ items: await listAdminRooms(app.deps, request.params.id) })
  );
  api.post(
    AdminHotelRoute.HotelRooms,
    {
      ...ADMIN,
      schema: {
        ...TAGS,
        params: IdParams,
        body: RoomInput,
        response: { 201: AdminRoom, ...DENIED_RESPONSES, 404: Problem, 422: Problem },
      },
    },
    async (request, reply) =>
      sendCreated(reply, await createRoom(app.deps, request.params.id, request.body))
  );
  api.get(
    AdminHotelRoute.Room,
    {
      ...ADMIN,
      schema: {
        ...TAGS,
        params: IdParams,
        response: { 200: AdminRoom, ...DENIED_RESPONSES, 404: Problem },
      },
    },
    async request => readAdminRoom(app.deps, request.params.id)
  );
  api.put(
    AdminHotelRoute.Room,
    {
      ...ADMIN,
      schema: {
        ...TAGS,
        params: IdParams,
        body: RoomInput,
        response: { 200: AdminRoom, ...DENIED_RESPONSES, 404: Problem, 422: Problem },
      },
    },
    async request => changeRoom(app.deps, request.params.id, request.body)
  );
  registerDeletion(app, { route: AdminHotelRoute.Room, remove: deleteRoom });
}

export async function registerAdminHotelRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  api.get(
    AdminHotelRoute.Hotels,
    { ...ADMIN, schema: { ...TAGS, response: { 200: AdminHotels, ...DENIED_RESPONSES } } },
    async () => ({ items: await listAdminHotels(app.deps) })
  );
  api.post(
    AdminHotelRoute.Hotels,
    {
      ...ADMIN,
      schema: {
        ...TAGS,
        body: HotelInput,
        response: { 201: AdminHotel, ...DENIED_RESPONSES, 422: Problem },
      },
    },
    async (request, reply) =>
      sendCreated(reply, await saveHotel(app.deps, { id: null, input: request.body }))
  );
  api.get(
    AdminHotelRoute.Hotel,
    {
      ...ADMIN,
      schema: {
        ...TAGS,
        params: IdParams,
        response: { 200: AdminHotel, ...DENIED_RESPONSES, 404: Problem },
      },
    },
    async request => readAdminHotel(app.deps, request.params.id)
  );
  api.put(
    AdminHotelRoute.Hotel,
    {
      ...ADMIN,
      schema: {
        ...TAGS,
        params: IdParams,
        body: HotelInput,
        response: { 200: AdminHotel, ...DENIED_RESPONSES, 404: Problem, 422: Problem },
      },
    },
    async request => saveHotel(app.deps, { id: request.params.id, input: request.body })
  );
  registerDeletion(app, { route: AdminHotelRoute.Hotel, remove: deleteHotel });
  registerRoomRoutes(app);
}
