# FE-STATE — State

[← FE-SPLIT](04-smart-presentational.md) · [Index](README.md) · [FE-DATA →](06-data-access.md)

Stack `angular22-primeng-tailwind` · 4 rules (2 auto, 2 review). Legend and terms: [Index](README.md#legend).

### FE-STATE-01 · review

Shared client state lives in services declared with `@Service()` (the Angular 22 default for `ng generate service`; dependencies only via `inject()`), as private writable signals exposed as readonly (`asReadonly()`) or `computed`.

- **Kept:** `UserStoreService`, `ReservationFormStateService`.

### FE-STATE-02 · auto

No NgRx, no `BehaviorSubject` for state. RxJS is for streams (HTTP, debounced input), converted at the edge with `toSignal`.

### FE-STATE-03 · auto

Every manual `subscribe` is bound to `takeUntilDestroyed()` (or `DestroyRef`); intervals and DOM listeners are cleaned up.

- **Fixed:** 107 `subscribe` vs 22 teardowns; uncleared `setInterval` in `book-table-form.ts:90`; `window.addEventListener('storage')` never removed.

### FE-STATE-04 · review

Server reads that depend on signal parameters use `httpResource()` (or `rxResource()` for composed streams), stable since Angular 22; the service exposes a factory returning the resource and the page reads `value()`, `isLoading()`, `error()`. Dependent reads use `chain()`, not nested subscriptions. Writes (POST/PUT/DELETE) stay `Observable<T>` methods.

---

[← FE-SPLIT](04-smart-presentational.md) · [Index](README.md) · [FE-DATA →](06-data-access.md)
