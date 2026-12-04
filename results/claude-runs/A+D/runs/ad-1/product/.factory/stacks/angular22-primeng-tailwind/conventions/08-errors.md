# FE-ERR — Errors and async states

[← FE-HTTP](07-http-interceptors.md) · [Index](README.md) · [FE-FORM →](09-forms.md)

Stack `angular22-primeng-tailwind` · 4 rules (0 auto, 4 review). Legend and terms: [Index](README.md#legend).

### FE-ERR-01 · review

One `AppError` model (`status`, `message`, `rule`, `fieldErrors`) of the skeleton (`core/errors/`), produced by `errorInterceptor` from the server's RFC 9457 problem (`detail` → `message`, kept for logs, `rule`, `errors[]` → `fieldErrors`); components never inspect raw `HttpErrorResponse`.

- **Fixed:** `error.status === 403` checks in pages.

### FE-ERR-02 · review

Every data-driven view renders four states: loading, empty, error (with retry when meaningful), content.

### FE-ERR-03 · review

Field errors from the server are shown on the matching form controls; other errors via the toast service.

### FE-ERR-04 · review

A global `ErrorHandler` in `core/errors/` reports unexpected errors; nothing is swallowed silently.

### FE-ERR-05 · review

What a person reads about a failed request is the app's own text, chosen by the rule the server names, else by the status, else the page's general text — `describeRequestFailure(error, texts)` of the skeleton (`core/errors/`); the server's `detail` and `errors[].message` are for logs. A page runs its requests through the skeleton's `RequestState` (busy, field errors on their fields, one message), never its own busy flag, `subscribe` and error mapping.

- **Why:** run-8 F1: the same request state written six ways, the failure text chosen five times, 20 hand-written subscriptions; and the skills taught both «show `detail`» and «never show `detail`».

---

[← FE-HTTP](07-http-interceptors.md) · [Index](README.md) · [FE-FORM →](09-forms.md)
