import { InjectionToken, Service, inject, signal } from '@angular/core';
import type { FactoryEvent } from '@contracts';
import { FactoryApiService } from '@core/api/factory-api-service/factory-api-service';
import { StreamStatus } from '../stream-status.enum';
import { MAX_RECENT_EVENTS } from '@shared/config/console.config';

export type EventSourceFactory = (url: string) => EventSource;

/** Creates the browser EventSource; replaced in tests. */
export const EVENT_SOURCE_FACTORY = new InjectionToken<EventSourceFactory>('EVENT_SOURCE_FACTORY', {
  factory: () => url => new EventSource(url),
});

/** EventSource.CLOSED; kept as a constant so tests can run without a browser EventSource. */
const EVENT_SOURCE_CLOSED = 2;

/**
 * Live factory events over SSE (thesis 3.5). The browser reconnects by itself and
 * sends Last-Event-ID, so the server replays what was missed from the event log.
 */
@Service()
export class FactoryStreamService {
  private readonly api = inject(FactoryApiService);
  private readonly createSource = inject(EVENT_SOURCE_FACTORY);
  private readonly listeners = new Set<(event: FactoryEvent) => void>();
  private readonly statusState = signal<StreamStatus>(StreamStatus.Closed);
  private readonly recentEvents = signal<readonly FactoryEvent[]>([]);
  private source: EventSource | null = null;
  private readonly onFactoryEvent = (message: Event) =>
    this.receive((message as MessageEvent<string>).data);

  readonly status = this.statusState.asReadonly();
  readonly events = this.recentEvents.asReadonly();

  /** Opens the stream from `after` (0 = full history). */
  connect(after = 0): void {
    this.disconnect();
    this.recentEvents.set([]);
    this.statusState.set(StreamStatus.Connecting);
    const source = this.createSource(`${this.api.buildStreamUrl()}?after=${after}`);
    source.onopen = () => this.statusState.set(StreamStatus.Open);
    source.onerror = () =>
      this.statusState.set(
        source.readyState === EVENT_SOURCE_CLOSED ? StreamStatus.Closed : StreamStatus.Connecting
      );
    source.addEventListener('factory', this.onFactoryEvent);
    this.source = source;
  }

  disconnect(): void {
    this.source?.removeEventListener('factory', this.onFactoryEvent);
    this.source?.close();
    this.source = null;
    this.statusState.set(StreamStatus.Closed);
  }

  onEvent(listener: (event: FactoryEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private receive(data: string): void {
    const event = JSON.parse(data) as FactoryEvent;
    this.recentEvents.update(list => [...list, event].slice(-MAX_RECENT_EVENTS));
    for (const listener of this.listeners) listener(event);
  }
}
