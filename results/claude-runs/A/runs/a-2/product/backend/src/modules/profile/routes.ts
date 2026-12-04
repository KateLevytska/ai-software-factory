import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import { Code, Email, Name, Password, Phone } from '../../core/schemas.ts';
import { requireUser, revokeSessions } from '../../core/auth.ts';
import { hashPassword, verifyPassword } from '../../core/crypto.ts';
import { AppError, invalid } from '../../core/errors.ts';
import { normalizeEmail, normalizePhone } from '../../core/validation.ts';
import { consumeCode, issueCode } from '../auth/codes.ts';
import { presentUser } from '../auth/present.ts';
import { assertNewPassword } from '../auth/routes.ts';
import { readImage } from '../files/routes.ts';

const ProfileUpdate = Type.Object({
  firstName: Name,
  lastName: Name,
  phone: Type.Union([Phone, Type.Null(), Type.Literal('')]),
});
const EmailChange = Type.Object({ email: Email, password: Password });
const CodeOnly = Type.Object({ code: Code });
const PasswordChange = Type.Object({ currentPassword: Password, password: Password, passwordConfirmation: Password });

export const profileRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const { db, mailer, storage, clock } = app.deps;

  app.get('/', async (request) => presentUser(requireUser(request)));

  app.patch('/', { schema: { body: ProfileUpdate } }, async (request) => {
    const user = requireUser(request);
    const { firstName, lastName, phone } = request.body;
    const updated = await db
      .updateTable('users')
      .set({ first_name: firstName.trim(), last_name: lastName.trim(), phone: phone ? normalizePhone(phone) : null })
      .where('id', '=', user.id)
      .returningAll()
      .executeTakeFirstOrThrow();
    return presentUser(updated);
  });

  /** Asks to change the e-mail: a code goes to the new address; the change happens when it is confirmed. */
  app.post('/email', { schema: { body: EmailChange } }, async (request, reply) => {
    const user = requireUser(request);
    const email = normalizeEmail(request.body.email);
    if (!(await verifyPassword(request.body.password, user.password_hash))) {
      throw invalid({ password: 'Невірний пароль. Введіть свій поточний пароль' });
    }
    if (email === user.email) throw invalid({ email: 'Це ваш поточний e-mail. Введіть нову адресу' });
    const taken = await db.selectFrom('users').select('id').where('email', '=', email).executeTakeFirst();
    if (taken) {
      throw new AppError(409, 'EMAIL_TAKEN', 'Цей e-mail уже використовується', {
        email: 'Цей e-mail уже використовується. Введіть іншу адресу',
      });
    }
    await issueCode(db, mailer, user, 'change_email', email, clock());
    return reply.status(202).send({ email });
  });

  app.post('/email/confirm', { schema: { body: CodeOnly } }, async (request) => {
    const user = requireUser(request);
    const email = await consumeCode(db, user.id, 'change_email', request.body.code, clock());
    try {
      const updated = await db
        .updateTable('users')
        .set({ email, email_confirmed_at: clock() })
        .where('id', '=', user.id)
        .returningAll()
        .executeTakeFirstOrThrow();
      return presentUser(updated);
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new AppError(409, 'EMAIL_TAKEN', 'Цей e-mail уже використовується', {
          email: 'Цей e-mail уже використовується. Введіть іншу адресу',
        });
      }
      throw error;
    }
  });

  app.post('/password', { schema: { body: PasswordChange } }, async (request, reply) => {
    const user = requireUser(request);
    const { currentPassword, password, passwordConfirmation } = request.body;
    if (!(await verifyPassword(currentPassword, user.password_hash))) {
      throw invalid({ currentPassword: 'Невірний поточний пароль. Введіть пароль, з яким ви входите' });
    }
    assertNewPassword(password, passwordConfirmation);
    await db
      .updateTable('users')
      .set({ password_hash: await hashPassword(password) })
      .where('id', '=', user.id)
      .execute();
    // Other devices sign in again with the new password.
    await revokeSessions(db, user.id, request.sessionTokenHash);
    return reply.status(204).send();
  });

  app.put('/photo', async (request) => {
    const user = requireUser(request);
    const { data, extension } = readImage(request);
    const key = await storage.put('profiles', data, extension);
    const updated = await db
      .updateTable('users')
      .set({ photo_key: key })
      .where('id', '=', user.id)
      .returningAll()
      .executeTakeFirstOrThrow();
    if (user.photo_key) await storage.delete(user.photo_key);
    return presentUser(updated);
  });

  app.delete('/photo', async (request) => {
    const user = requireUser(request);
    const updated = await db
      .updateTable('users')
      .set({ photo_key: null })
      .where('id', '=', user.id)
      .returningAll()
      .executeTakeFirstOrThrow();
    if (user.photo_key) await storage.delete(user.photo_key);
    return presentUser(updated);
  });
};
