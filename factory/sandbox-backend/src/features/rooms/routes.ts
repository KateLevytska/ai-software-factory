import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { HttpStatus } from '../../core/http-status.ts';
import {
  CleanupRequest,
  CleanupResult,
  RoomOffer,
  RoomOfferList,
  RoomOfferQuery,
  RoomRequest,
} from './schemas.ts';
import { createRoom, deleteTestData, listOffers, deleteLeftoverTestData } from './service.ts';

/** The feature's paths, in Fastify's form of the contract's (BE-CQ-19). */
enum RoomRoute {
  Offers = '/room-offers',
  TestRooms = '/test/rooms',
  TestCleanup = '/test/cleanup',
  TestSweep = '/test/sweep',
}

export async function registerRoomRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();

  api.get(
    RoomRoute.Offers,
    { schema: { querystring: RoomOfferQuery, response: { 200: RoomOfferList, 422: Problem } } },
    async request => listOffers(app.deps, request.query)
  );

  // Test data per test (QA-DATA-02), deleted for good after it (QA-DATA-07); never registered in production.
  if (!app.deps.config.enableTestSupport) return;
  api.post(
    RoomRoute.TestRooms,
    { schema: { body: RoomRequest, response: { 201: RoomOffer, 422: Problem } } },
    async (request, reply) =>
      reply.code(HttpStatus.Created).send(await createRoom(app.deps, request.body))
  );
  api.post(
    RoomRoute.TestCleanup,
    { schema: { body: CleanupRequest, response: { 200: CleanupResult, 422: Problem } } },
    async request => deleteTestData(app.deps, request.body)
  );
  api.post(RoomRoute.TestSweep, { schema: { response: { 200: CleanupResult } } }, async () =>
    deleteLeftoverTestData(app.deps)
  );
}
