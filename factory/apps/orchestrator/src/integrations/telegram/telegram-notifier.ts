// The same messages as the e-mail notifier, to a Telegram chat through a bot (one HTTPS call
// per message, Bot API sendMessage). The chat id is read from the bot's updates once the
// person has written to the bot. Listens to the event bus only; a failure never reaches the
// orchestrator.
import type { FactoryEvent } from '../../../../../packages/contracts/src/index.ts';
import type { EventBus } from '../../events/event-bus.ts';
import type { EmailNotifier, Mail } from '../email/email-notifier.ts';

export interface TelegramSettings {
  readonly enabled: boolean;
  readonly chatId: string;
}
export interface TelegramStatus {
  readonly enabled: boolean;
  readonly token: boolean;
  readonly chatId: string;
  readonly sent: number;
  readonly lastError: string | null;
}
export interface TelegramNotifierOptions {
  readonly settings: TelegramSettings;
  readonly token: string | null;
  /** The e-mail notifier composes the messages; both tell the same things. */
  readonly composer: Pick<EmailNotifier, 'compose'>;
}
export interface TelegramChat {
  readonly id: string;
  readonly title: string;
}

const API = 'https://api.telegram.org';
const TIMEOUT_MS = 15_000;
/** How much of a Telegram answer an error message keeps. */
const MESSAGE_LENGTH = 200;

interface Update {
  readonly message?: { readonly chat: { readonly id: number; readonly title?: string; readonly first_name?: string; readonly username?: string } };
}

const describeError = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export class TelegramNotifier {
  private readonly settings: TelegramSettings;
  private readonly token: string | null;
  private readonly composer: Pick<EmailNotifier, 'compose'>;
  private sent = 0;
  private lastError: string | null = null;
  private stop: (() => void) | null = null;

  constructor(options: TelegramNotifierOptions) {
    this.settings = options.settings;
    this.token = options.token;
    this.composer = options.composer;
  }

  attach(bus: EventBus): void {
    this.stop?.();
    this.stop = bus.subscribe(event => void this.follow(event));
  }
  detach(): void {
    this.stop?.();
    this.stop = null;
  }

  status(): TelegramStatus {
    return { enabled: this.settings.enabled, token: this.token !== null, chatId: this.settings.chatId, sent: this.sent, lastError: this.lastError };
  }

  /** The chats that wrote to the bot lately: the person picks theirs. */
  async listChats(): Promise<TelegramChat[]> {
    const result = await this.call<Update[]>('getUpdates', {});
    const chats = new Map<string, TelegramChat>();
    for (const update of result) {
      const chat = update.message?.chat;
      if (chat) chats.set(String(chat.id), { id: String(chat.id), title: chat.title ?? [chat.first_name, chat.username && `@${chat.username}`].filter(Boolean).join(' ') });
    }
    return [...chats.values()];
  }

  async send(mail: Mail, chatId = this.settings.chatId): Promise<void> {
    if (!chatId) throw new Error('no Telegram chat chosen');
    await this.call('sendMessage', { chat_id: chatId, text: `${mail.subject}\n\n${mail.text}`, disable_web_page_preview: true });
  }

  private async follow(event: FactoryEvent): Promise<void> {
    if (!this.settings.enabled || !this.settings.chatId) return;
    const mail = this.composer.compose(event);
    if (!mail) return;
    try {
      await this.send(mail);
      this.sent += 1;
      this.lastError = null;
    } catch (error) {
      this.lastError = describeError(error);
    }
  }

  private async call<T>(method: string, body: Record<string, unknown>): Promise<T> {
    if (!this.token) throw new Error('the Telegram bot token is not set');
    const response = await fetch(`${API}/bot${this.token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const answer = (await response.json().catch(() => null)) as { ok?: boolean; result?: T; description?: string } | null;
    if (!response.ok || !answer?.ok) {
      throw new Error(`Telegram answered ${response.status}: ${(answer?.description ?? '').slice(0, MESSAGE_LENGTH)}`);
    }
    return answer.result as T;
  }
}
