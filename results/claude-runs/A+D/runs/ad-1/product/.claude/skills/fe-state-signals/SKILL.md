---
name: fe-state-signals
description: Describes how shared client state is held in @Service() classes with private writable signals and readonly views, and how RxJS streams are bridged and torn down. Use when state must outlive a component or be shared between features, and whenever code subscribes, sets timers or adds DOM listeners.
---

# Client state with signals

Rules: FE-STATE-01 … FE-STATE-03.

## Store service

```ts
import { Service, computed, signal } from '@angular/core';

/** Holds the items the user has picked before checkout. */
@Service()
export class SelectionService {
  private readonly items = signal<readonly SelectionItem[]>([]);

  readonly all = this.items.asReadonly();
  readonly count = computed(() => this.items().length);

  add(item: SelectionItem): void {
    this.items.update(items => (items.some(existing => existing.id === item.id) ? items : [...items, item]));
  }

  remove(id: string): void {
    this.items.update(items => items.filter(item => item.id !== id));
  }
}
```

- Writable signals are `private`; consumers get `asReadonly()` or `computed` (FE-STATE-01).
- State changes go through named methods, never by handing out the writable signal.
- Collections are immutable (`readonly T[]`, `update` returns a new array).
- Dependencies use `inject()`; `@Service()` requires it.
- No NgRx and no `BehaviorSubject` for state (FE-STATE-02).

## RxJS at the edges

RxJS is for streams: HTTP writes, debounced input, websockets. Convert to a signal where the view consumes it.

```ts
private readonly destroyRef = inject(DestroyRef);

protected readonly query = signal('');
protected readonly suggestions = toSignal(
  toObservable(this.query).pipe(debounceTime(SEARCH_TIMING.debounceMs), switchMap(query => this.search.suggest(query))),
  { initialValue: [] }
);

constructor() {
  const id = setInterval(() => this.clock.set(new Date()), CLOCK_TIMING.tickMs);
  this.destroyRef.onDestroy(() => clearInterval(id));
}
```

`SEARCH_TIMING` and `CLOCK_TIMING` are imported settings from the feature's `*.config.ts` (FE-STRUCT-11); the example's timer belongs to a stateful service, outside pure utils.

## Teardown checklist (FE-STATE-03)

- [ ] A page's request goes through the skeleton's `RequestState` (`core/errors/request-state.ts`), which binds it to the page's life; any other `.subscribe(` in a component or directive has `takeUntilDestroyed()` — none is left unbound, not even a single HTTP call (FE-STATE-03).
- [ ] Every `setInterval` / `setTimeout` that can outlive the component is cleared in `destroyRef.onDestroy`.
- [ ] Every `addEventListener` has a matching `removeEventListener`, or uses a host listener.

The reference had 107 `subscribe` calls and 22 teardowns, an uncleared interval and a never-removed `storage` listener.
