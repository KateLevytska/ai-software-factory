// HTTP of test support: registered only when the configuration enables it (never in production).
import { sendCreated, sendNoContent } from '../../core/replies.ts';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import {
  CleanupInput,
  ClockInput,
  Mails,
  MailsQuery,
  Processed,
  Swept,
  TestUser,
  TestUserInput,
} from './schemas.ts';
import {
  removeTestData,
  createTestUser,
  listMails,
  setClock,
  resetLockouts,
  runOutbox,
  deleteMarkedTestData,
} from './service.ts';

enum TestRoute {
  Clock = '/test/clock',
  MailList = '/test/mails',
  Lockouts = '/test/sign-in-lockouts',
  Users = '/test/users',
  Outbox = '/test/outbox',
  Cleanup = '/test/cleanup',
  Sweep = '/test/sweep',
}

const TEST = { tags: ['test-support'] };

function registerStateRoutes(app: FastifyInstance): void {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  api.put(
    TestRoute.Clock,
    { schema: { ...TEST, body: ClockInput, response: { 204: {}, 422: Problem } } },
    async (request, reply) => {
      setClock(app.deps, request.body.now);
      return sendNoContent(reply);
    }
  );
  api.delete(
    TestRoute.Clock,
    { schema: { ...TEST, response: { 204: {} } } },
    async (_request, reply) => {
      setClock(app.deps, null);
      return sendNoContent(reply);
    }
  );
  api.delete(
    TestRoute.Lockouts,
    { schema: { ...TEST, response: { 204: {} } } },
    async (_request, reply) => {
      await resetLockouts(app.deps);
      return sendNoContent(reply);
    }
  );
  api.get(
    TestRoute.MailList,
    { schema: { ...TEST, querystring: MailsQuery, response: { 200: Mails, 422: Problem } } },
    async request => ({
      items: listMails(app.deps, request.query.to).map(mail => ({
        ...mail,
        sentAt: mail.sentAt.toISOString(),
      })),
    })
  );
  api.post(TestRoute.Outbox, { schema: { ...TEST, response: { 200: Processed } } }, async () => ({
    processed: await runOutbox(app.deps),
  }));
}

export async function registerTestSupportRoutes(app: FastifyInstance): Promise<void> {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  registerStateRoutes(app);
  api.post(
    TestRoute.Users,
    {
      schema: {
        ...TEST,
        body: TestUserInput,
        response: { 201: TestUser, 409: Problem, 422: Problem },
      },
    },
    async (request, reply) => {
      const id = await createTestUser(app.deps, request.body);
      const { email, role } = request.body;
      return sendCreated(reply, { id, email: email.toLowerCase(), role });
    }
  );
  api.post(
    TestRoute.Cleanup,
    { schema: { ...TEST, body: CleanupInput, response: { 204: {}, 422: Problem } } },
    async (request, reply) => {
      await removeTestData(app.deps, request.body);
      return sendNoContent(reply);
    }
  );
  api.post(TestRoute.Sweep, { schema: { ...TEST, response: { 200: Swept } } }, async () =>
    deleteMarkedTestData(app.deps)
  );
}
