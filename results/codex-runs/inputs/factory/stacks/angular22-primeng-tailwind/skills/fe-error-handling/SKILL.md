---
name: fe-error-handling
description: Defines the AppError model, the four async view states (loading, empty, error, content), where field errors and toasts are shown, and the global error handler. Use for every data-driven view and every user action that calls the server.
---

# Errors and async states

Rules: FE-ERR-01 … FE-ERR-04, FE-FORM-05.

## AppError (in `core/errors/app-error.model.ts`)

```ts
export interface AppError {
  readonly status: number; // 0 = network
  readonly message: string; // the problem's `detail`: for logs, never shown (FE-ERR-05)
  readonly rule: string | null; // the domain rule the server enforced (problem `rule`, e.g. BKG-INV-001)
  readonly fieldErrors: Readonly<Record<string, string>>; // from the problem's errors[].field
}
```

The server answers every error with the RFC 9457 problem of the API contract: `{ type, title, status, detail, rule?, errors?: [{ field, message }] }`. The skeleton has `AppError`, `toAppError`, `describeRequestFailure` and `RequestState` in `core/errors/`: a page says what failed in its own words, chosen by `rule`, else the status, else its general text (FE-ERR-05) — never the server's `detail`.

```ts
protected readonly save = new RequestState(); // in the page: busy, fieldErrors, message
protected submit(): void {
  this.save.run(this.hotels.save(this.form().value()), {
    texts: { byRule: { [RuleId.BkgRes003]: text.mapLink }, fallback: text.saveFailed }, // RuleId: core/config/rule-id.enum.ts, generated
    done: () => this.toast.success(text.saved),
  });
}
```

Produced only by `errorInterceptor`. Components never inspect `HttpErrorResponse` or status codes as strings (FE-ERR-01). The reference checked `error.status === 403` inside pages.

## Four states for every data-driven view (FE-ERR-02)

```html
@let list = orders.value() ?? [];
@if (orders.isLoading()) {
  <acme-loading-state />
} @else if (orders.error()) {
  <acme-error-state [message]="text.loadFailed" (retry)="orders.reload()" />
} @else if (list.length === 0) {
  <acme-empty-state [message]="text.noOrders" />
} @else {
  <acme-orders-list [orders]="list" />
}
```

`LoadingState`, `ErrorState` and `EmptyState` live in `shared/ui/`; create them once, reuse everywhere.

## Where each error goes (FE-ERR-03)

| Error                                    | Shown                                                                                          |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `fieldErrors` from the server for a form | on the matching form field, next to client validation messages                                 |
| Action failed (save, cancel, pay)        | `RequestState.message()` by the action, or a toast with it (`ToastService.error`, FE-PRIME-04) |
| Read failed                              | the view's error state with retry                                                              |
| Unexpected exception                     | reported by the global `ErrorHandler` in `core/errors/` (FE-ERR-04)                            |

Client-side validation is a convenience; the server's verdict is always displayed (FE-FORM-05).

**The words are the app's own (FE-TEXT-01).** The server's `detail` and `errors[].message` are English and technical (`must NOT have fewer than 1 characters`): never show them. Show the app's text chosen by what the server names — `rule` (`BKG-INV-003` → «Заїзд не може бути в минулому»), the field and the kind of problem, the status — from the feature's constants, with one general text when nothing matches. A client check that mirrors a server rule uses the same limits and pattern as the server, so both say the same (FE-FORM-05): a time zone the client accepts and the server refuses is a form that cannot be saved.

**A retry shows its loading (FE-ERR-02).** `reload()` of a failed resource keeps the old `error()` while `status()` is `'reloading'`: test `isLoading()` before `error()` as above, and read what failed with `toAppError(resource.error())` — the `AppError` the interceptor built — to choose the text, never one fixed «failed» message for every cause.

## Don't

- `catchError(() => of([]))` that hides a failure as "empty".
- `subscribe()` without an `error` branch for a user action (the reference's `BookTableForm.onSubmit`).
- `console.error` instead of the error handler.
