import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/** The one door for outgoing e-mail: a stub now, a mail service later. */
export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

interface Logger {
  info(object: object, message: string): void;
  error(object: object, message: string): void;
}

const consoleLogger: Logger = {
  info: (object, message) => console.log(JSON.stringify({ level: 'info', msg: message, ...object })),
  error: (object, message) => console.error(JSON.stringify({ level: 'error', msg: message, ...object })),
};

/** Logs every letter and appends it as a JSON line to a file, until a mail service is connected. */
export class LogMailer implements Mailer {
  private readonly file: string;
  private readonly log: Logger;

  constructor(file: string, log: Logger = consoleLogger) {
    this.file = file;
    this.log = log;
  }

  async send(message: MailMessage): Promise<void> {
    const entry = { ...message, sentAt: new Date().toISOString() };
    this.log.info({ mail: { to: message.to, subject: message.subject } }, 'mail stub: letter sent');
    try {
      await mkdir(path.dirname(this.file), { recursive: true });
      await appendFile(this.file, JSON.stringify(entry) + '\n', 'utf8');
    } catch (error) {
      this.log.error({ err: error }, 'mail stub: cannot write the mail log');
    }
  }
}

/** Keeps letters in memory: for tests. */
export class MemoryMailer implements Mailer {
  readonly sent: MailMessage[] = [];

  async send(message: MailMessage): Promise<void> {
    this.sent.push(message);
  }

  lastTo(to: string): MailMessage | undefined {
    return this.sent.filter((message) => message.to === to.toLowerCase()).at(-1);
  }
}
