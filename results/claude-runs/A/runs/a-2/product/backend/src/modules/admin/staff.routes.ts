import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import { Email, IdParams, Name } from '../../core/schemas.ts';
import { requireRole, revokeSessions } from '../../core/auth.ts';
import { AppError, invalid, notFound } from '../../core/errors.ts';
import { normalizeEmail } from '../../core/validation.ts';
import { PRODUCT_CONFIG } from '../../core/product.ts';
import type { AccountStatus, User } from '../../core/db-types.ts';
import type { Db } from '../../core/db.ts';
import { issueCode } from '../auth/codes.ts';
import { presentUser } from '../auth/present.ts';

const NewStaff = Type.Object({
  email: Email,
  firstName: Name,
  lastName: Name,
  role: Type.Union([Type.Literal('receptionist'), Type.Literal('admin')]),
  hotelId: Type.Optional(Type.Union([Type.Integer({ minimum: 1 }), Type.Null()])),
});

const StaffQuery = Type.Object({ includeArchived: Type.Optional(Type.Boolean()) });

async function staffMember(db: Db, id: number) {
  const row = await db
    .selectFrom('users')
    .leftJoin('hotels', 'hotels.id', 'users.hotel_id')
    .selectAll('users')
    .select('hotels.name as hotel_name')
    .where('users.id', '=', id)
    .where('users.role', 'in', ['receptionist', 'admin'])
    .executeTakeFirst();
  if (!row) throw notFound('Працівника не знайдено');
  return row;
}

function presentStaff(row: User & { hotel_name: string | null }) {
  return { ...presentUser(row), hotelName: row.hotel_name, invitationPending: row.password_hash === null };
}

const INVITATION = `Вас додано до команди ${PRODUCT_CONFIG.identity.name}. Щоб почати роботу, встановіть пароль на сторінці «Встановити пароль» (посилання «Забули пароль?» на сторінці входу).`;

/** Staff accounts: receptionists (each at one hotel) and admins. */
export const staffRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const { db, mailer, clock } = app.deps;

  app.addHook('onRequest', async (request) => {
    requireRole(request, 'admin');
  });

  app.get('/', { schema: { querystring: StaffQuery } }, async (request) => {
    let query = db
      .selectFrom('users')
      .leftJoin('hotels', 'hotels.id', 'users.hotel_id')
      .selectAll('users')
      .select('hotels.name as hotel_name')
      .where('users.role', 'in', ['receptionist', 'admin'])
      .orderBy('users.role')
      .orderBy('users.last_name')
      .orderBy('users.first_name');
    if (!request.query.includeArchived) query = query.where('users.status', '<>', 'archived');
    return (await query.execute()).map(presentStaff);
  });

  app.post('/', { schema: { body: NewStaff } }, async (request, reply) => {
    const { firstName, lastName, role } = request.body;
    const email = normalizeEmail(request.body.email);
    const hotelId = role === 'receptionist' ? (request.body.hotelId ?? null) : null;
    if (role === 'receptionist') {
      const hotel = hotelId && (await db.selectFrom('hotels').select('id').where('id', '=', hotelId).executeTakeFirst());
      if (!hotel) throw invalid({ hotelId: 'Виберіть готель, у якому працюватиме адміністратор рецепції' });
    }
    const taken = await db.selectFrom('users').select('id').where('email', '=', email).executeTakeFirst();
    if (taken) {
      throw new AppError(409, 'EMAIL_TAKEN', 'Цей e-mail уже використовується', {
        email: 'Обліковий запис з цим e-mail уже існує. Введіть іншу адресу',
      });
    }
    const user = await db
      .insertInto('users')
      .values({
        email,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        role,
        hotel_id: hotelId,
        password_hash: null,
        phone: null,
        photo_key: null,
        email_confirmed_at: null,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    await issueCode(db, mailer, user, 'set_password', email, clock(), INVITATION);
    return reply.status(201).send(presentStaff(await staffMember(db, user.id)));
  });

  app.post('/:id/invite', { schema: { params: IdParams } }, async (request) => {
    const member = await staffMember(db, request.params.id);
    if (member.status !== 'active') throw new AppError(409, 'ACCOUNT_NOT_ACTIVE', 'Спершу розблокуйте працівника');
    await issueCode(db, mailer, member, 'set_password', member.email, clock(), INVITATION);
    return presentStaff(member);
  });

  const setStatus = (path: string, from: AccountStatus[], to: AccountStatus) =>
    app.post(path, { schema: { params: IdParams } }, async (request) => {
      const admin = requireRole(request, 'admin');
      if (request.params.id === admin.id) {
        throw new AppError(409, 'SELF_STATUS_CHANGE', 'Не можна змінити стан власного облікового запису');
      }
      const member = await staffMember(db, request.params.id);
      if (!from.includes(member.status)) {
        throw new AppError(409, 'ACTION_NOT_ALLOWED', 'Цю дію не можна виконати для працівника в поточному стані');
      }
      await db.updateTable('users').set({ status: to }).where('id', '=', member.id).execute();
      if (to !== 'active') await revokeSessions(db, member.id);
      return presentStaff(await staffMember(db, member.id));
    });

  setStatus('/:id/block', ['active'], 'blocked');
  setStatus('/:id/unblock', ['blocked'], 'active');
  setStatus('/:id/archive', ['active', 'blocked'], 'archived');
};
