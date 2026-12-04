// E-mail on the events a person must act on: a task done, failed or blocked, a task waiting
// at an approval gate, the Factory paused. Listens to the event bus only (thesis 2.6.1: the
// log is the source of truth); a failure to send never reaches the orchestrator.
// Transport: Resend (an API key) or, without a key, a line in integrations/email.log —
// the same content, so the module can be tried without an account.
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { EventType, TaskState, type FactoryEvent } from '../../../../../packages/contracts/src/index.ts';
import type { EventBus } from '../../events/event-bus.ts';
import type { FactoryStore } from '../../store/database.ts';
import type { EmailSettings } from '../config.ts';
import { renderHtml, renderText, type MessageView } from './email-template.ts';

export interface Mail {
  readonly subject: string;
  readonly text: string;
  /** The same message as HTML, for clients that show it. */
  readonly html?: string;
}
export interface MailTransport {
  readonly name: string;
  send(mail: Mail, to: readonly string[], from: string): Promise<void>;
}
export interface EmailStatus {
  readonly enabled: boolean;
  readonly transport: string;
  readonly to: readonly string[];
  readonly sent: number;
  readonly lastError: string | null;
}
export interface EmailNotifierOptions {
  readonly settings: EmailSettings;
  readonly transport: MailTransport;
  readonly store: FactoryStore;
  /** Link put into every message. */
  readonly consoleUrl: string | null;
}

const RESEND_URL = 'https://api.resend.com/emails';
const TIMEOUT_MS = 15_000;
/** How much of a Resend answer an error message keeps. */
const MESSAGE_LENGTH = 200;
const VERBS: Readonly<Record<string, string>> = {
  [TaskState.Done]: 'is done',
  [TaskState.Failed]: 'failed',
  [TaskState.Blocked]: 'is blocked',
  [TaskState.Waiting]: 'is waiting for your decision',
  [TaskState.Rework]: 'was sent back for rework',
};

export class ResendTransport implements MailTransport {
  readonly name = 'resend';
  private readonly apiKey: string;
  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }
  async send(mail: Mail, to: readonly string[], from: string): Promise<void> {
    const response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from, to, subject: mail.subject, text: mail.text, ...(mail.html ? { html: mail.html } : {}) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      const answer = (await response.text()).slice(0, MESSAGE_LENGTH);
      throw new Error(`Resend answered ${response.status}: ${answer}`);
    }
  }
}

/** No account: every mail is appended to a log file, one JSON line each. */
export class LogTransport implements MailTransport {
  readonly name = 'log';
  private readonly file: string;
  constructor(file: string) {
    this.file = file;
  }
  async send(mail: Mail, to: readonly string[], from: string): Promise<void> {
    mkdirSync(dirname(this.file), { recursive: true });
    appendFileSync(this.file, `${JSON.stringify({ ts: new Date().toISOString(), from, to, ...mail })}\n`);
  }
}

/** The reason, cause or gate the event names. */
const describeWhy = (event: FactoryEvent): string | null => {
  const why = event.data['reason'] ?? event.data['cause'] ?? event.data['gate'];
  return why ? String(why) : null;
};

const describeError = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export class EmailNotifier {
  private readonly settings: EmailSettings;
  private readonly transport: MailTransport;
  private readonly store: FactoryStore;
  private readonly consoleUrl: string | null;
  private sent = 0;
  private lastError: string | null = null;
  private stop: (() => void) | null = null;

  constructor(options: EmailNotifierOptions) {
    this.settings = options.settings;
    this.transport = options.transport;
    this.store = options.store;
    this.consoleUrl = options.consoleUrl;
  }

  attach(bus: EventBus): void {
    this.stop?.();
    this.stop = bus.subscribe(event => {
      const mail = this.compose(event);
      if (mail) void this.deliver(mail);
    });
  }
  detach(): void {
    this.stop?.();
    this.stop = null;
  }

  status(): EmailStatus {
    return {
      enabled: this.settings.enabled,
      transport: this.transport.name,
      to: this.settings.to,
      sent: this.sent,
      lastError: this.lastError,
    };
  }

  /** A message on request (the console's test button). */
  async sendTest(mail: Mail, to: readonly string[]): Promise<void> {
    await this.transport.send(mail, to, this.settings.from);
  }

  /** What a person is told about; null for every other event. */
  compose(event: FactoryEvent): Mail | null {
    if (event.type === EventType.FactoryPaused) return this.composePause(event);
    if (event.type !== EventType.TaskStateChanged || !event.taskId) return null;
    const state = String(event.data['to'] ?? '');
    if (!this.settings.states.includes(state)) return null;
    return this.composeTask(event, state);
  }

  private composePause(event: FactoryEvent): Mail {
    const reason = String(event.data['reason'] ?? 'no reason given');
    return this.render({ title: 'The Factory', verb: 'paused itself', role: null, state: null, why: reason, consoleUrl: this.consoleUrl }, 'Factory paused');
  }

  private composeTask(event: FactoryEvent, state: string): Mail {
    const task = this.store.findTask(event.taskId ?? '');
    const title = task ? `${task.id} ${task.title}` : String(event.taskId);
    const verb = VERBS[state] ?? `moved to ${state}`;
    const view: MessageView = { title, verb, role: task?.role ?? event.agent ?? null, state, why: describeWhy(event), consoleUrl: this.consoleUrl };
    return this.render(view, `[Factory] ${title} ${verb}`);
  }

  private render(view: MessageView, subject: string): Mail {
    return { subject, text: renderText(view), html: renderHtml(view) };
  }

  private async deliver(mail: Mail): Promise<void> {
    if (!this.settings.enabled || this.settings.to.length === 0) return;
    try {
      await this.transport.send(mail, this.settings.to, this.settings.from);
      this.sent += 1;
      this.lastError = null;
    } catch (error) {
      this.lastError = describeError(error);
    }
  }
}
