import type { Db } from './core/db.ts';
import { hashPassword } from './core/crypto.ts';
import { isValidEmail, normalizeEmail, passwordProblem } from './core/validation.ts';

export interface FirstAdmin {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

/** The first admin account exists after installation: created once, when there is no admin yet. */
export async function ensureFirstAdmin(db: Db, admin: FirstAdmin): Promise<boolean> {
  const existing = await db.selectFrom('users').select('id').where('role', '=', 'admin').executeTakeFirst();
  if (existing) return false;
  const email = normalizeEmail(admin.email);
  if (!isValidEmail(email)) throw new Error('ADMIN_EMAIL is not a valid e-mail');
  const problem = passwordProblem(admin.password);
  if (problem) throw new Error(`ADMIN_PASSWORD: ${problem}`);
  await db
    .insertInto('users')
    .values({
      email,
      password_hash: await hashPassword(admin.password),
      first_name: admin.firstName,
      last_name: admin.lastName,
      role: 'admin',
      hotel_id: null,
      phone: null,
      photo_key: null,
      email_confirmed_at: new Date(),
    })
    .execute();
  return true;
}
