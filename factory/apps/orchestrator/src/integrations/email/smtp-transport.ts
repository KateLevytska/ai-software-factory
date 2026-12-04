// Plain SMTP with STARTTLS and AUTH (the person's own mail account: Gmail with an app
// password, or any provider's SMTP). No dependency: the dialogue is a few lines, and the
// orchestrator keeps its dependencies to the agent SDK and Fastify.
import { connect as connectTcp, type Socket } from 'node:net';
import { connect as connectTls, type TLSSocket } from 'node:tls';
import type { Mail, MailTransport } from './email-notifier.ts';

export interface SmtpSettings {
  readonly host: string;
  readonly port: number;
  readonly user: string;
  readonly password: string;
}

const TIMEOUT_MS = 20_000;
const IMPLICIT_TLS_PORT = 465;
const OK_CODES = /^(2|3)\d\d/;
/** How much of a server answer an error message keeps. */
const MESSAGE_LENGTH = 200;
const CRLF = '\r\n';
const ID_RADIX = 36;

const base64 = (text: string): string => Buffer.from(text, 'utf8').toString('base64');
/** A header word with non-ASCII letters, RFC 2047. */
const encodeWord = (text: string): string => (/^[\x20-\x7e]*$/.test(text) ? text : `=?UTF-8?B?${base64(text)}?=`);
/** The display name of "Name <address>" encoded, the address kept. */
const encodeAddress = (value: string): string => {
  const match = /^(.*?)\s*<([^>]+)>$/.exec(value.trim());
  return match ? `${encodeWord(match[1].replace(/^"|"$/g, ''))} <${match[2]}>` : value.trim();
};
/** Base64 body lines wrapped at 76 characters; dot-stuffing is unnecessary for base64. */
const part = (text: string): string => base64(text).replace(/(.{76})/g, `$1${CRLF}`);
const addressOnly = (value: string): string => /<([^>]+)>/.exec(value)?.[1] ?? value.trim();

/** One SMTP session: lines in, one reply (possibly multi-line) out. */
class Session {
  private socket: Socket | TLSSocket;
  private buffer = '';
  private waiting: ((reply: string) => void) | null = null;
  private failed: ((error: Error) => void) | null = null;

  constructor(socket: Socket | TLSSocket) {
    this.socket = socket;
    this.listen();
  }

  static async open(settings: SmtpSettings): Promise<Session> {
    const implicit = settings.port === IMPLICIT_TLS_PORT;
    const socket = implicit
      ? connectTls({ host: settings.host, port: settings.port, servername: settings.host })
      : connectTcp({ host: settings.host, port: settings.port });
    socket.setTimeout(TIMEOUT_MS, () => socket.destroy(new Error('SMTP timed out')));
    await new Promise<void>((resolve, reject) => {
      socket.once(implicit ? 'secureConnect' : 'connect', () => resolve());
      socket.once('error', reject);
    });
    const session = new Session(socket);
    await session.expect(null);
    return session;
  }

  /** Sends a line and checks the reply code. */
  async expect(line: string | null): Promise<string> {
    if (line !== null) this.socket.write(line + CRLF);
    const reply = await new Promise<string>((resolve, reject) => {
      this.waiting = resolve;
      this.failed = reject;
      this.drain();
    });
    if (!OK_CODES.test(reply)) throw new Error(`SMTP refused ${line?.split(' ')[0] ?? 'greeting'}: ${reply.slice(0, MESSAGE_LENGTH)}`);
    return reply;
  }

  /** STARTTLS on a plain connection, then the socket is the TLS one. */
  async upgrade(host: string): Promise<void> {
    await this.expect('STARTTLS');
    const plain = this.socket;
    plain.removeAllListeners('data');
    this.socket = await new Promise<TLSSocket>((resolve, reject) => {
      const tls = connectTls({ socket: plain, servername: host }, () => resolve(tls));
      tls.once('error', reject);
    });
    this.listen();
  }

  close(): void {
    this.socket.end();
  }

  private listen(): void {
    this.socket.on('data', chunk => {
      this.buffer += chunk.toString('utf8');
      this.drain();
    });
    this.socket.on('error', error => this.failed?.(error));
  }

  /** A complete reply ends with "<code> " (not "<code>-") at a line start. */
  private drain(): void {
    if (!this.waiting) return;
    const lines = this.buffer.split(CRLF);
    const end = lines.findIndex(line => /^\d{3}(?: |$)/.test(line));
    if (end < 0) return;
    const reply = lines.slice(0, end + 1).join('\n');
    this.buffer = lines.slice(end + 1).join(CRLF);
    const resolve = this.waiting;
    this.waiting = null;
    this.failed = null;
    resolve(reply);
  }
}

export class SmtpTransport implements MailTransport {
  readonly name: string;
  private readonly settings: SmtpSettings;
  constructor(settings: SmtpSettings) {
    this.settings = settings;
    this.name = `smtp ${settings.host}`;
  }

  async send(mail: Mail, to: readonly string[], from: string): Promise<void> {
    const session = await Session.open(this.settings);
    try {
      await session.expect('EHLO factory.local');
      if (this.settings.port !== IMPLICIT_TLS_PORT) {
        await session.upgrade(this.settings.host);
        await session.expect('EHLO factory.local');
      }
      await session.expect(`AUTH PLAIN ${base64(`\0${this.settings.user}\0${this.settings.password}`)}`);
      await session.expect(`MAIL FROM:<${addressOnly(from)}>`);
      for (const recipient of to) await session.expect(`RCPT TO:<${addressOnly(recipient)}>`);
      await session.expect('DATA');
      await session.expect(this.message(mail, to, from) + CRLF + '.');
      await session.expect('QUIT');
    } finally {
      session.close();
    }
  }

  private message(mail: Mail, to: readonly string[], from: string): string {
    const id = `${Date.now()}.${Math.random().toString(ID_RADIX).slice(2)}`;
    const headers = [
      `From: ${encodeAddress(from)}`,
      `To: ${to.map(encodeAddress).join(', ')}`,
      `Subject: ${encodeWord(mail.subject)}`,
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: <${id}@factory.local>`,
      'MIME-Version: 1.0',
    ];
    if (!mail.html) return [...headers, 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64'].join(CRLF) + CRLF + CRLF + part(mail.text);
    const boundary = `=_factory_${id}`;
    const alternative = [
      `--${boundary}`,
      'Content-Type: text/plain; charset=utf-8',
      'Content-Transfer-Encoding: base64',
      '',
      part(mail.text),
      `--${boundary}`,
      'Content-Type: text/html; charset=utf-8',
      'Content-Transfer-Encoding: base64',
      '',
      part(mail.html),
      `--${boundary}--`,
    ];
    return [...headers, `Content-Type: multipart/alternative; boundary="${boundary}"`].join(CRLF) + CRLF + CRLF + alternative.join(CRLF);
  }
}
