import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { DeleteResponses } from '../../core/delete-schema.ts';
import { Problem } from '../../core/errors.ts';
import { HttpStatus } from '../../core/http-status.ts';
import { HotelParams } from '../../core/hotel-schema.ts';
import { requireAdmin } from '../../core/security.ts';
import {
  AdminHotel,
  AdminHotelPage,
  HotelListQuery,
  HotelSave,
  ReceptionistListQuery,
  ReceptionistPage,
} from './schemas.ts';
import {
  addHotel,
  changeHotel,
  getHotel,
  listActiveReceptionists,
  listHotels,
  removeHotel,
} from './service.ts';

/** The feature's paths, the contract's in Fastify's form (BE-CQ-19). */
enum AdminHotelRoute {
  List = '/admin/hotels',
  Item = '/admin/hotels/:hotelId',
  Receptionists = '/admin/receptionists',
}

export async function registerAdminHotelRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();

  api.get(
    AdminHotelRoute.List,
    {
      preHandler: requireAdmin,
      schema: {
        querystring: HotelListQuery,
        response: { 200: AdminHotelPage, 401: Problem, 403: Problem, 422: Problem },
      },
    },
    async request => listHotels(app.deps, request.query)
  );

  api.post(
    AdminHotelRoute.List,
    {
      preHandler: requireAdmin,
      schema: {
        body: HotelSave,
        response: { 201: AdminHotel, 401: Problem, 403: Problem, 422: Problem },
      },
    },
    async (request, reply) =>
      reply.code(HttpStatus.Created).send(await addHotel(app.deps, request.body))
  );

  api.get(
    AdminHotelRoute.Item,
    {
      preHandler: requireAdmin,
      schema: {
        params: HotelParams,
        response: { 200: AdminHotel, 401: Problem, 403: Problem, 404: Problem },
      },
    },
    async request => getHotel(app.deps, request.params.hotelId)
  );

  api.put(
    AdminHotelRoute.Item,
    {
      preHandler: requireAdmin,
      schema: {
        params: HotelParams,
        body: HotelSave,
        response: { 200: AdminHotel, 401: Problem, 403: Problem, 404: Problem, 422: Problem },
      },
    },
    async request => changeHotel(app.deps, request.params.hotelId, request.body)
  );

  api.delete(
    AdminHotelRoute.Item,
    {
      preHandler: requireAdmin,
      schema: {
        params: HotelParams,
        response: DeleteResponses,
      },
    },
    async (request, reply) => {
      await removeHotel(app.deps, request.params.hotelId);
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );

  api.get(
    AdminHotelRoute.Receptionists,
    {
      preHandler: requireAdmin,
      schema: {
        querystring: ReceptionistListQuery,
        response: { 200: ReceptionistPage, 401: Problem, 403: Problem, 422: Problem },
      },
    },
    async request => listActiveReceptionists(app.deps, request.query)
  );
}
