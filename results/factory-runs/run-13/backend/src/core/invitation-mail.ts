// The e-mail that carries an invitation's code (UC-21): sent when a member of staff is invited and
// again when the invited person asks for a new code.
import { EmailKind } from './db-schema.ts';
import { CODE_MINUTES } from './email-codes.ts';
import type { Mail } from './mailer.ts';

export const buildInvitationMail = (to: string, code: string): Mail => ({
  to,
  kind: EmailKind.InvitationCode,
  subject: 'You are invited',
  text: `Your invitation code is ${code}. It is valid for ${CODE_MINUTES} minutes.`,
  code,
});
