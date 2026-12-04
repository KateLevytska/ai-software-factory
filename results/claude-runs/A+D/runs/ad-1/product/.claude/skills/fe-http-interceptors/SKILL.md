---
name: fe-http-interceptors
description: Defines the three functional HTTP interceptors of this stack - auth header, single-flight 401 refresh and error-envelope mapping - and how they are registered. Use when touching authentication plumbing, token handling or global HTTP behaviour.
---

# HTTP interceptors

Rules: FE-HTTP-01 … FE-HTTP-05.

## Registration (once, in `app.config.ts`)

```ts
// core/http/app-interceptors.ts
export const APP_INTERCEPTORS: readonly HttpInterceptorFn[] = [errorInterceptor, authInterceptor, refreshInterceptor];
// app.config.ts
provideHttpClient(withInterceptors([...APP_INTERCEPTORS]));
```

Order matters. The first interceptor is the outermost: it sees the request first and the response **last**. So `errorInterceptor` comes first and maps whatever is left; `refreshInterceptor` comes last, closest to the server, where a 401 is still an `HttpErrorResponse` — placed after `errorInterceptor` it would only ever see an `AppError` and never refresh. Its retry goes straight to the server, so it sets the new token itself. `app-interceptors.spec.ts` tests the whole chain: 401 → refresh → retry; failed refresh → `AppError` 401 and sign-out; a problem → `AppError` with `detail` and `rule`. Do not add `withFetch()`; fetch is the default in Angular 22 and `withFetch()` is deprecated.

## authInterceptor

```ts
/** Adds the access token to requests for our API only. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(SessionService).accessToken();
  const isApi = req.url.startsWith(environment.apiBaseUrl);
  return token && isApi
    ? next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))
    : next(req);
};
```

Third-party URLs never receive the token (FE-HTTP-02).

## refreshInterceptor (FE-HTTP-03)

- On `401` from the API (not from the refresh endpoint itself), call `SessionService.refresh()`.
- Concurrent 401s share **one** refresh call; the others wait for its result.
- Retry the original request once with the new token. If refresh fails, sign out and navigate to `AppRoute.Login`.
- No timers: the reference refreshed on a `setTimeout` with a `bufferMinutes * 59 * 1000` bug.

## errorInterceptor (FE-HTTP-04)

Maps `HttpErrorResponse` to `AppError` (see `fe-error-handling`) as the outermost interceptor:

```ts
export const errorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(catchError((error: unknown) => throwError(() => toAppError(error))));
```

`toAppError` reads the server's RFC 9457 problem `{ type, title, status, detail, rule?, errors?: [{ field, message }] }` (the API contract's error body): `detail` → `message`, `rule` → `rule`, `errors[]` → `fieldErrors`. These are the server's words, for logs and for choosing a text: what the user reads comes from the app's constants by `rule`, field and status (`fe-error-handling` → The words are the app's own). It falls back to a generic message for network errors (`status === 0`) and bodies without `detail`, keeps an error that is already an `AppError`, and never exposes stack traces.

## Don't

- `console.log` of tokens, responses or errors (FE-HTTP-05); the reference logged access and id tokens.
- Building `Authorization` headers in services (FE-DATA-04).
- Reading `localStorage` outside `SessionService` (FE-AUTH-04).

## Tests

Each interceptor has a spec with `HttpTestingController` (see `fe-testing-services`): token attached only to API URLs; parallel 401s trigger exactly one refresh; a problem mapped to `AppError` (`detail`, `rule`, `fieldErrors`). And one spec runs `APP_INTERCEPTORS` together — the parts can each pass while their order breaks the refresh.
