# FE-HTTP — Interceptors

[← FE-DATA](06-data-access.md) · [Index](README.md) · [FE-ERR →](08-errors.md)

Stack `angular22-primeng-tailwind` · 5 rules (1 auto, 4 review). Legend and terms: [Index](README.md#legend).

### FE-HTTP-01 · review

Functional interceptors (`HttpInterceptorFn`) in `core/http/`, registered once with `provideHttpClient(withInterceptors([...APP_INTERCEPTORS]))`. Their order lives in `core/http/app-interceptors.ts` and is tested as one chain: `errorInterceptor` first (outermost, maps whatever is left), `authInterceptor`, `refreshInterceptor` last (innermost: it must see the raw 401 before anything maps it). Do not add `withFetch()`: fetch is the default and `withFetch()` is deprecated in Angular 22; use `reportUploadProgress`/`reportDownloadProgress` instead of `reportProgress`.

- **Fixed:** no interceptors in the reference.
- **Fixed (run-3 review, case 75):** the order `[auth, refresh, error]` let `errorInterceptor` turn a 401 into `AppError` before `refreshInterceptor` saw it: the token was never refreshed.

### FE-HTTP-02 · review

`authInterceptor` attaches the access token to API requests only (same origin as `apiBaseUrl`).

### FE-HTTP-03 · review

`refreshInterceptor` handles `401` by one shared refresh call, retries the original request once, and signs out on refresh failure. No timer-based refresh.

- **Fixed:** `setTimeout` refresh with `bufferMinutes * 59 * 1000` bug.

### FE-HTTP-04 · review

`errorInterceptor` maps the server's RFC 9457 problem `{ type, title, status, detail, rule?, errors?: [{ field, message }] }` (the API contract's error body) to an `AppError` (FE-ERR-01); an error that is already an `AppError` passes unchanged.

### FE-HTTP-05 · auto

Tokens are never logged; no `console.*` in `src/app` (use the error handler).

- **Fixed:** `console.log('Access Token:', ...)` in `user-store-service.ts:106`; 42 `console.log`.

---

[← FE-DATA](06-data-access.md) · [Index](README.md) · [FE-ERR →](08-errors.md)
