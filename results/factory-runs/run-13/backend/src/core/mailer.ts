// The one door e-mail leaves the product through (architecture: Mailer). Until a mail service is
// connected the stub writes the e-mail to the log and, with test support on, keeps it in
// `sent_emails` for `GET /test/emails`; a service replaces the stub without a change in any caller.
import type { Kysely } from 'kysely';
import type { Database, EmailKind } from './db-schema.ts';

/** An e-mail as the callers write it: `kind` and `code` let black-box tests find what they wait for. */
export interface Mail {
  readonly to: string;
  readonly kind: EmailKind;
  readonly subject: string;
  readonly text: string;
  /** Of an e-mail with a confirmation code. */
  readonly code?: string;
  /** Of a notification: the booking it is about. */
  readonly bookingId?: string;
}

export interface Mailer {
  send(mail: Mail): Promise<void>;
}

/** What the stub is set up with: where it logs and whether it records and prints what it was given. */
interface StubMailerOptions {
  readonly db: Kysely<Database>;
  readonly log: (line: string) => void;
  /** Keeps the e-mails in `sent_emails` (test support only). */
  readonly record: boolean;
  /** A code is in the log only in development: a log is read by more people than the e-mail's addressee. */
  readonly logCodes: boolean;
}

export function createStubMailer(options: StubMailerOptions): Mailer {
  return {
    async send(mail) {
      options.log(
        options.logCodes
          ? `e-mail to ${mail.to}: ${mail.subject}\n${mail.text}`
          : `e-mail to ${mail.to}: ${mail.subject}`
      );
      if (!options.record) return;
      await options.db
        .insertInto('sent_emails')
        .values({
          recipient: mail.to,
          kind: mail.kind,
          subject: mail.subject,
          body: mail.text,
          code: mail.code ?? null,
          booking_id: mail.bookingId ?? null,
        })
        .execute();
    },
  };
}
