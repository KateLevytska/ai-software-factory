// E-mail (codes, notifications) through one interface. Until a mail service is connected the stub
// logs that an e-mail went out — to whom and about what, never its code (DEF-SEC-05) — and keeps the
// latest ones for the test-support route `GET /test/mails`.

export interface Mail {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly sentAt: Date;
}

export interface Mailer {
  send(mail: Mail): Promise<void>;
  /** The e-mails sent to an address, newest first (the stub keeps them; a real service keeps none). */
  listSent(to: string): readonly Mail[];
}

/** How many e-mails the stub keeps in memory. */
const KEPT_MAILS = 500;

export class StubMailer implements Mailer {
  private readonly sent: Mail[] = [];
  private readonly writeLog: (message: string) => void;

  constructor(writeLog: (message: string) => void) {
    this.writeLog = writeLog;
  }

  async send(mail: Mail): Promise<void> {
    this.sent.unshift(mail);
    this.sent.splice(KEPT_MAILS);
    this.writeLog(`mail to ${mail.to}: ${mail.subject}`);
  }

  listSent(to: string): readonly Mail[] {
    const address = to.toLowerCase();
    return this.sent.filter(mail => mail.to.toLowerCase() === address);
  }
}
