// Writes every event to the append-only log first, then notifies live
// subscribers (SSE). The log, not the stream, is the source of truth (thesis 3.5).
import type { FactoryEvent } from '../../../../packages/contracts/src/index.ts';
import type { FactoryStore } from '../store/database.ts';

type Listener = (event: FactoryEvent) => void;

export class EventBus {
  private readonly listeners = new Set<Listener>();
  private readonly store: FactoryStore;

  constructor(store: FactoryStore) {
    this.store = store;
  }

  publish(event: Omit<FactoryEvent, 'seq' | 'ts'>): FactoryEvent {
    const stored = this.store.appendEvent(event);
    for (const listener of this.listeners) listener(stored);
    return stored;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
