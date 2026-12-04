import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { HttpStatus } from '../../core/http-status.ts';
import {
  TestBooking,
  TestBookingCreate,
  TestCleanup,
  TestClock,
  TestDeliveryFailure,
  TestEmailPage,
  TestEmailsQuery,
  TestMapLink,
  TestRemoved,
  TestUser,
  TestUserCreate,
} from './schemas.ts';
import {
  createTestBooking,
  createTestUser,
  failTestDeliveries,
  listTestEmails,
  registerTestMapLink,
  removeMarkedRecords,
  removeNamedRecords,
  resetSignInLockouts,
  resetTestClock,
  setTestClock,
} from './service.ts';

/** The feature's paths, the contract's in Fastify's form (BE-CQ-19); every one is under /test/. */
enum TestSupportRoute {
  Users = '/test/users',
  Bookings = '/test/bookings',
  Clock = '/test/clock',
  SignInLockouts = '/test/sign-in-lockouts',
  Cleanup = '/test/cleanup',
  Sweep = '/test/sweep',
  Emails = '/test/emails',
  MapLinks = '/test/map-links',
  DeliveryFailures = '/test/delivery-failures',
}

export async function registerTestSupportRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();

  api.post(
    TestSupportRoute.Users,
    { schema: { body: TestUserCreate, response: { 201: TestUser, 409: Problem, 422: Problem } } },
    async (request, reply) =>
      reply.code(HttpStatus.Created).send(await createTestUser(app.deps, request.body))
  );

  api.post(
    TestSupportRoute.Bookings,
    {
      schema: {
        body: TestBookingCreate,
        response: { 201: TestBooking, 404: Problem, 409: Problem, 422: Problem },
      },
    },
    async (request, reply) =>
      reply.code(HttpStatus.Created).send(await createTestBooking(app.deps, request.body))
  );

  api.get(
    TestSupportRoute.Emails,
    { schema: { querystring: TestEmailsQuery, response: { 200: TestEmailPage, 422: Problem } } },
    async request => listTestEmails(app.deps, request.query)
  );

  api.post(
    TestSupportRoute.DeliveryFailures,
    { schema: { body: TestDeliveryFailure, response: { 204: Type.Null(), 422: Problem } } },
    async (request, reply) => {
      failTestDeliveries(app.deps, request.body);
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );

  api.post(
    TestSupportRoute.MapLinks,
    { schema: { body: TestMapLink, response: { 204: Type.Null(), 422: Problem } } },
    async (request, reply) => {
      registerTestMapLink(app.deps, request.body);
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );

  api.put(
    TestSupportRoute.Clock,
    { schema: { body: TestClock, response: { 200: TestClock, 422: Problem } } },
    async request => setTestClock(app.deps, request.body)
  );

  api.delete(
    TestSupportRoute.Clock,
    { schema: { response: { 204: Type.Null() } } },
    async (_request, reply) => {
      resetTestClock(app.deps);
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );

  api.delete(
    TestSupportRoute.SignInLockouts,
    { schema: { response: { 204: Type.Null() } } },
    async (_request, reply) => {
      await resetSignInLockouts(app.deps);
      return reply.code(HttpStatus.NoContent).send(null);
    }
  );

  api.post(
    TestSupportRoute.Cleanup,
    { schema: { body: TestCleanup, response: { 200: TestRemoved, 422: Problem } } },
    async request => removeNamedRecords(app.deps, request.body)
  );

  api.post(TestSupportRoute.Sweep, { schema: { response: { 200: TestRemoved } } }, async () =>
    removeMarkedRecords(app.deps)
  );
}
