import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { IdParams } from '../../core/schemas.ts';
import { requireUser } from '../../core/auth.ts';
import { notFound } from '../../core/errors.ts';

const LIST_LIMIT = 50;

/** The bell: the signed-in account's notifications in the app. */
export const notificationRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const { db, clock } = app.deps;

  const unreadCount = async (userId: number) => {
    const row = await db
      .selectFrom('notifications')
      .select((eb) => eb.fn.countAll<number>().as('count'))
      .where('user_id', '=', userId)
      .where('read_at', 'is', null)
      .executeTakeFirstOrThrow();
    return Number(row.count);
  };

  app.get('/', async (request) => {
    const user = requireUser(request);
    const rows = await db
      .selectFrom('notifications')
      .selectAll()
      .where('user_id', '=', user.id)
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')
      .limit(LIST_LIMIT)
      .execute();
    return {
      unreadCount: await unreadCount(user.id),
      items: rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        bookingId: row.booking_id,
        title: row.title,
        body: row.body,
        read: row.read_at !== null,
        createdAt: row.created_at.toISOString(),
      })),
    };
  });

  app.get('/unread-count', async (request) => ({ unreadCount: await unreadCount(requireUser(request).id) }));

  app.post('/:id/read', { schema: { params: IdParams } }, async (request) => {
    const user = requireUser(request);
    const result = await db
      .updateTable('notifications')
      .set({ read_at: clock() })
      .where('id', '=', request.params.id)
      .where('user_id', '=', user.id)
      .where('read_at', 'is', null)
      .executeTakeFirst();
    if (result.numUpdatedRows === 0n) {
      const exists = await db
        .selectFrom('notifications')
        .select('id')
        .where('id', '=', request.params.id)
        .where('user_id', '=', user.id)
        .executeTakeFirst();
      if (!exists) throw notFound('Сповіщення не знайдено');
    }
    return { unreadCount: await unreadCount(user.id) };
  });

  app.post('/read-all', async (request) => {
    const user = requireUser(request);
    await db
      .updateTable('notifications')
      .set({ read_at: clock() })
      .where('user_id', '=', user.id)
      .where('read_at', 'is', null)
      .execute();
    return { unreadCount: 0 };
  });
};
