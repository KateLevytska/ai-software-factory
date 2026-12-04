import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import type { FactoryEvent } from '@contracts';
import { EVENT_SOURCE_FACTORY, FactoryStreamService } from './factory-stream-service';
import { StreamStatus } from '../stream-status.enum';
import { EventType } from '@contracts';

class FakeEventSource {
  static readonly CLOSED = 2;
  readonly url: string;
  readyState = 0;
  closed = false;
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private handler: ((item: { data: string }) => void) | null = null;
  constructor(url: string) {
    this.url = url;
  }
  addEventListener(_type: string, handler: (item: { data: string }) => void) {
    this.handler = handler;
  }
  removeEventListener() {
    this.handler = null;
  }
  emit(event: Partial<FactoryEvent>) {
    this.handler?.({ data: JSON.stringify(event) });
  }
  close() {
    this.closed = true;
  }
}

describe('FactoryStreamService', () => {
  let service: FactoryStreamService;
  let sources: FakeEventSource[];

  beforeEach(() => {
    sources = [];
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        {
          provide: EVENT_SOURCE_FACTORY,
          useValue: (url: string) => sources[sources.push(new FakeEventSource(url)) - 1],
        },
      ],
    });
    service = TestBed.inject(FactoryStreamService);
  });

  it('connects from the given sequence and reports the connection status', () => {
    service.connect(5);
    expect(sources[0].url).toBe('/api/events/stream?after=5');
    expect(service.status()).toBe(StreamStatus.Connecting);
    sources[0].onopen?.();
    expect(service.status()).toBe(StreamStatus.Open);
  });

  it('keeps recent events and notifies listeners', () => {
    const seen: number[] = [];
    service.onEvent(event => seen.push(event.seq));
    service.connect();
    sources[0].emit({ seq: 1, type: EventType.FactoryStarted });
    sources[0].emit({ seq: 2, type: EventType.RunStarted });
    expect(seen).toEqual([1, 2]);
    expect(service.events().map(event => event.type)).toEqual(['factory.started', 'run.started']);
  });

  it('closes the previous stream and drops its listener on reconnect', () => {
    const seen: number[] = [];
    service.onEvent(event => seen.push(event.seq));
    service.connect();
    service.connect(0);
    expect(sources[0].closed).toBe(true);
    sources[0].emit({ seq: 9, type: EventType.RunStarted });
    expect(seen).toEqual([]);
    expect(sources).toHaveLength(2);
  });
});
