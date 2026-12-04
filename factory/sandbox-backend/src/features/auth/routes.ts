import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { HttpStatus } from '../../core/http-status.ts';
import { GuestToken, GuestTokenRequest } from './schemas.ts';
import { issueGuestToken } from './service.ts';

/** The feature's paths, in Fastify's form of the contract's (BE-CQ-19). */
enum AuthRoute {
  Guest = '/auth/guest-token',
}

export async function registerAuthRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();

  api.post(
    AuthRoute.Guest,
    { schema: { body: GuestTokenRequest, response: { 201: GuestToken, 422: Problem } } },
    async (request, reply) =>
      reply.code(HttpStatus.Created).send(issueGuestToken(app.deps, request.body))
  );
}
