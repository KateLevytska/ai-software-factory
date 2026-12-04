import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import { Code, Email, Name, Password } from '../../core/schemas.ts';
import { hashPassword, verifyPassword } from '../../core/crypto.ts';
import { createSession, requireUser, revokeSessions } from '../../core/auth.ts';
import { AppError, invalid } from '../../core/errors.ts';
import { normalizeEmail, passwordProblem } from '../../core/validation.ts';
import type { User } from '../../core/db-types.ts';
import { consumeCode, issueCode } from './codes.ts';
import { presentUser } from './present.ts';

const Credentials = Type.Object({ email: Email, password: Password });
const Registration = Type.Object({
  firstName: Name,
  lastName: Name,
  email: Email,
  password: Password,
  passwordConfirmation: Password,
});
const EmailCode = Type.Object({ email: Email, code: Code });
const EmailOnly = Type.Object({ email: Email });
const PasswordReset = Type.Object({ email: Email, code: Code, password: Password, passwordConfirmation: Password });

/** Checks a new password and its confirmation; throws field errors. */
export function assertNewPassword(password: string, confirmation: string): void {
  const problem = passwordProblem(password);
  if (problem) throw invalid({ password: problem });
  if (password !== confirmation) throw invalid({ passwordConfirmation: 'Паролі не збігаються. Введіть той самий пароль ще раз' });
}

export function assertCanSignIn(user: User): void {
  if (user.status === 'blocked') {
    throw new AppError(403, 'ACCOUNT_BLOCKED', 'Обліковий запис заблоковано. Зверніться до адміністратора');
  }
  if (user.status === 'archived') {
    throw new AppError(403, 'ACCOUNT_ARCHIVED', 'Обліковий запис архівовано. Зверніться до адміністратора');
  }
}

export const authRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const { db, mailer, clock } = app.deps;

  const findByEmail = (email: string) =>
    db.selectFrom('users').selectAll().where('email', '=', normalizeEmail(email)).executeTakeFirst();

  const session = async (user: User) => ({
    token: await createSession(db, user.id, clock()),
    user: presentUser(user),
  });

  app.post('/register', { schema: { body: Registration } }, async (request, reply) => {
    const { firstName, lastName, password, passwordConfirmation } = request.body;
    const email = normalizeEmail(request.body.email);
    assertNewPassword(password, passwordConfirmation);
    const existing = await findByEmail(email);
    if (existing && (existing.email_confirmed_at !== null || existing.role !== 'customer')) {
      throw new AppError(409, 'EMAIL_TAKEN', 'Цей e-mail уже зареєстровано', {
        email: 'Цей e-mail уже зареєстровано. Увійдіть або відновіть пароль',
      });
    }
    const values = {
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      password_hash: await hashPassword(password),
    };
    const user = existing
      ? await db.updateTable('users').set(values).where('id', '=', existing.id).returningAll().executeTakeFirstOrThrow()
      : await db
          .insertInto('users')
          .values({ ...values, email, role: 'customer', email_confirmed_at: null, phone: null, hotel_id: null, photo_key: null })
          .returningAll()
          .executeTakeFirstOrThrow();
    await issueCode(db, mailer, user, 'confirm_email', email, clock());
    return reply.status(201).send({ email, confirmationRequired: true });
  });

  app.post('/confirm-email', { schema: { body: EmailCode } }, async (request) => {
    const user = await findByEmail(request.body.email);
    if (!user) throw invalid({ code: 'Код невірний або прострочений. Перевірте лист або надішліть код ще раз' });
    assertCanSignIn(user);
    await consumeCode(db, user.id, 'confirm_email', request.body.code, clock());
    const confirmed = await db
      .updateTable('users')
      .set({ email_confirmed_at: clock() })
      .where('id', '=', user.id)
      .returningAll()
      .executeTakeFirstOrThrow();
    return session(confirmed);
  });

  app.post('/resend-code', { schema: { body: EmailOnly } }, async (request, reply) => {
    const user = await findByEmail(request.body.email);
    // The answer is the same whether the account exists or not.
    if (user && user.status === 'active' && user.email_confirmed_at === null && user.role === 'customer') {
      await issueCode(db, mailer, user, 'confirm_email', user.email, clock());
    }
    return reply.status(202).send({ sent: true });
  });

  app.post('/login', { schema: { body: Credentials } }, async (request) => {
    const user = await findByEmail(request.body.email);
    const passwordOk = await verifyPassword(request.body.password, user?.password_hash ?? null);
    if (!user || !passwordOk) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Невірний e-mail або пароль. Перевірте їх і спробуйте ще раз');
    }
    assertCanSignIn(user);
    if (user.email_confirmed_at === null) {
      await issueCode(db, mailer, user, 'confirm_email', user.email, clock());
      throw new AppError(409, 'EMAIL_NOT_CONFIRMED', 'Підтвердьте e-mail: ми надіслали новий код на вашу пошту');
    }
    return session(user);
  });

  app.post('/logout', async (request, reply) => {
    if (request.sessionTokenHash) {
      await db.deleteFrom('sessions').where('token_hash', '=', request.sessionTokenHash).execute();
    }
    return reply.status(204).send();
  });

  app.get('/session', async (request) => ({ user: presentUser(requireUser(request)) }));

  app.post('/password/forgot', { schema: { body: EmailOnly } }, async (request, reply) => {
    const user = await findByEmail(request.body.email);
    if (user && user.status === 'active') {
      await issueCode(db, mailer, user, 'set_password', user.email, clock());
    }
    return reply.status(202).send({ sent: true });
  });

  /** Sets a new password with a code from a letter: a forgotten password or a staff invitation. */
  app.post('/password/reset', { schema: { body: PasswordReset } }, async (request) => {
    const { code, password, passwordConfirmation } = request.body;
    assertNewPassword(password, passwordConfirmation);
    const user = await findByEmail(request.body.email);
    if (!user) throw invalid({ code: 'Код невірний або прострочений. Перевірте лист або надішліть код ще раз' });
    assertCanSignIn(user);
    await consumeCode(db, user.id, 'set_password', code, clock());
    const updated = await db
      .updateTable('users')
      .set({ password_hash: await hashPassword(password), email_confirmed_at: user.email_confirmed_at ?? clock() })
      .where('id', '=', user.id)
      .returningAll()
      .executeTakeFirstOrThrow();
    await revokeSessions(db, user.id);
    return session(updated);
  });
};
