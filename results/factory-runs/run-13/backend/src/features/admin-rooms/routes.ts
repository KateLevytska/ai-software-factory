import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { DeleteResponses } from '../../core/delete-schema.ts';
import { Problem } from '../../core/errors.ts';
import { HttpStatus } from '../../core/http-status.ts';
import { requireAdmin } from '../../core/security.ts';
import {
  AdminRoom,
  AdminRoomPage,
  HotelRoomsParams,
  RoomListQuery,
  RoomParams,
  RoomSave,
} from './schemas.ts';
import { addRoom, changeRoom, getRoom, listRooms, removeRoom } from './service.ts';

/** The feature's paths, the contract's in Fastify's form (BE-CQ-19). */
enum AdminRoomRoute {
  List = '/admin/hotels/:hotelId/rooms',
  Item = '/admin/rooms/:roomId',
}

export async function registerAdminRoomRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();

  api.get(
    AdminRoomRoute.List,
    {
      preHandler: requireAdmin,
      schema: {
        params: HotelRoomsParams,
        querystring: RoomListQuery,
        response: { 200: AdminRoomPage, 401: Problem, 403: Problem, 404: Problem, 422: Problem },
      },
    },
    async request => listRooms(app.deps, request.params.hotelId, request.query)
  );

  api.post(
    AdminRoomRoute.List,
    {
      preHandler: requireAdmin,
      schema: {
        params: HotelRoomsParams,
        body: RoomSave,
        response: { 201: AdminRoom, 401: Problem, 403: Problem, 404: Problem, 422: Problem },
      },
    },
    async (request, reply) =>
      reply
        .code(HttpStatus.Created)
        .send(await addRoom(app.deps, request.params.hotelId, request.body))
  );

  api.get(
    AdminRoomRoute.Item,
    {
      preHandler: requireAdmin,
      schema: {
        params: RoomParams,
        response: { 200: AdminRoom, 401: Problem, 403: Problem, 404: Problem },
      },
    },
    async request => getRoom(app.deps, request.params.roomId)
  );

  api.put(
    AdminRoomRoute.Item,
    {
      preHandler: requireAdmin,
      schema: {
        params: RoomParams,
        body: RoomSave,
        response: { 200: AdminRoom, 401: Problem, 403: Problem, 404: Problem, 422: Problem },
      },
    },
    async request => changeRoom(app.deps, request.params.roomId, request.body)
  );

  api.delete(
    AdminRoomRoute.Item,
    {
      preHandler: requireAdmin,
      schema: {
        params: RoomParams,
        response: DeleteResponses,
      },
    },
    async (request, reply) => {
      await removeRoom(app.deps, request.params.roomId);
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );
}
