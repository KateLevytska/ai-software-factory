import type { Db } from '../../core/db.ts';
import type { CodePurpose, User } from '../../core/db-types.ts';
import type { Mailer } from '../../core/mail.ts';
import { newNumericCode, sha256 } from '../../core/crypto.ts';
import { invalid } from '../../core/errors.ts';
import { PRODUCT_CONFIG } from '../../core/product.ts';

const LETTERS: Record<CodePurpose, (code: string, minutes: number) => { subject: string; text: string }> = {
  confirm_email: (code, minutes) => ({
    subject: `${PRODUCT_CONFIG.identity.name}: код підтвердження e-mail`,
    text: `Ваш код підтвердження: ${code}. Він дійсний ${minutes} хв. Якщо ви не реєструвалися, проігноруйте цей лист.`,
  }),
  change_email: (code, minutes) => ({
    subject: `${PRODUCT_CONFIG.identity.name}: підтвердження нової адреси`,
    text: `Код для зміни e-mail у профілі: ${code}. Він дійсний ${minutes} хв.`,
  }),
  set_password: (code, minutes) => ({
    subject: `${PRODUCT_CONFIG.identity.name}: встановлення пароля`,
    text: `Код для встановлення пароля: ${code}. Він дійсний ${minutes} хв. Відкрийте сторінку «Встановити пароль» і введіть його разом з новим паролем.`,
  }),
};

/** Issues a new code for the purpose (the earlier ones stop working) and sends it to the e-mail. */
export async function issueCode(
  db: Db,
  mailer: Mailer,
  user: Pick<User, 'id'>,
  purpose: CodePurpose,
  email: string,
  now: Date,
  intro = '',
): Promise<void> {
  const { confirmationCodeDigits, confirmationCodeTtlMinutes } = PRODUCT_CONFIG.accounts;
  const code = newNumericCode(confirmationCodeDigits);
  await db.transaction().execute(async (trx) => {
    await trx
      .updateTable('email_codes')
      .set({ consumed_at: now })
      .where('user_id', '=', user.id)
      .where('purpose', '=', purpose)
      .where('consumed_at', 'is', null)
      .execute();
    await trx
      .insertInto('email_codes')
      .values({
        user_id: user.id,
        purpose,
        email,
        code_hash: sha256(code),
        expires_at: new Date(now.getTime() + confirmationCodeTtlMinutes * 60_000),
      })
      .execute();
  });
  const letter = LETTERS[purpose](code, confirmationCodeTtlMinutes);
  await mailer.send({ to: email, subject: letter.subject, text: intro ? `${intro}\n\n${letter.text}` : letter.text });
}

const WRONG_CODE = 'Код невірний або прострочений. Перевірте лист або надішліть код ще раз';

/** Checks the code and spends it; returns the e-mail it was sent to. */
export async function consumeCode(db: Db, userId: number, purpose: CodePurpose, code: string, now: Date): Promise<string> {
  const row = await db
    .selectFrom('email_codes')
    .selectAll()
    .where('user_id', '=', userId)
    .where('purpose', '=', purpose)
    .where('consumed_at', 'is', null)
    .orderBy('id', 'desc')
    .executeTakeFirst();
  if (!row || row.expires_at <= now || row.attempts >= PRODUCT_CONFIG.accounts.confirmationCodeMaxAttempts) {
    throw invalid({ code: WRONG_CODE });
  }
  if (row.code_hash !== sha256(code)) {
    await db
      .updateTable('email_codes')
      .set({ attempts: row.attempts + 1 })
      .where('id', '=', row.id)
      .execute();
    throw invalid({ code: WRONG_CODE });
  }
  const spent = await db
    .updateTable('email_codes')
    .set({ consumed_at: now })
    .where('id', '=', row.id)
    .where('consumed_at', 'is', null)
    .executeTakeFirst();
  if (spent.numUpdatedRows === 0n) throw invalid({ code: WRONG_CODE });
  return row.email;
}
