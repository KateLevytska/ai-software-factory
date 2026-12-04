import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { HttpStatus } from '../../core/http-status.ts';
import { readPrincipal, requirePrincipal } from '../../core/security.ts';
import { Booking, BookingRequest } from './schemas.ts';
import { book } from './service.ts';

/** The feature's paths, in Fastify's form of the contract's (BE-CQ-19). */
enum BookingRoute {
  List = '/bookings',
}

export async function registerBookingRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();

  api.post(
    BookingRoute.List,
    {
      preHandler: requirePrincipal,
      schema: {
        body: BookingRequest,
        response: { 201: Booking, 401: Problem, 404: Problem, 409: Problem, 422: Problem },
        security: [{ bearer: [] }],
      },
    },
    async (request, reply) =>
      reply
        .code(HttpStatus.Created)
        .send(await book(app.deps, readPrincipal(request), request.body))
  );
}
