---
name: tpl-interceptor
description: Scaffolds HTTP interceptors - the standard set (auth header, single-flight 401 refresh, error envelope to AppError) with tests, or one custom pass-through interceptor. Use when setting up HTTP plumbing or adding a cross-cutting request concern.
requires:
  - tpl-role-guard
  - fe-guards-roles
  - fe-api-models
---

# HTTP interceptors

Rules: FE-HTTP-01 … FE-HTTP-05, FE-ERR-01.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-interceptor --variant standard --prefix acme
$SCAFFOLD tpl-interceptor --variant custom --name request-id --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-interceptor"`; `next` lists the follow-up edits. It never overwrites a file and exits with `{ "error": … }` on an invalid name or a missing prerequisite — fix the input, do not create the files by hand.

## Options

- `--variant standard` (default, no `--name`, once per project) or `custom` (needs `--name` without `-interceptor`).

## Creates

```
standard:
  core/http/auth.interceptor.ts(+spec)      token only for apiBaseUrl
  core/http/refresh.interceptor.ts(+spec)   parallel 401s → one refresh → retry once
  core/http/error.interceptor.ts(+spec)     any failure → AppError
  core/http/app-interceptors.ts(+spec)      APP_INTERCEPTORS in their order (with the skeleton's apiBaseUrlInterceptor);
                                            the spec runs the whole chain
custom:
  core/http/request-id.interceptor.ts(+spec) requestIdInterceptor
```

## Requires

standard: `core/auth/session-service/session-service.ts` and `core/auth/auth-endpoint.enum.ts` (run `tpl-role-guard` first), `src/environments/environment.ts`; the skeleton's `core/errors/` (AppError, toAppError) and `core/http/api-base-url.interceptor.ts`.

## After scaffolding

1. Register in `app.config.ts` in place of the skeleton's `[apiBaseUrlInterceptor]`: `provideHttpClient(withInterceptors([...APP_INTERCEPTORS]))`. The order lives in `APP_INTERCEPTORS` only: error first (outermost), then the base URL, auth, refresh last (innermost, where a 401 is still an `HttpErrorResponse`). A custom interceptor goes between `errorInterceptor` and `refreshInterceptor`.
2. Do not add `withFetch()` (default in Angular 22).
3. Title every generated test that proves an AC of your task with the task and the AC (`F-07 AC-6: refreshes once for parallel 401s …`, FE-TEST-05): the scaffold cannot know them.
4. The refresh interceptor refreshes only when the failed request carried the current access token: when its `Authorization` token differs from `session.accessToken()` — another request has refreshed meanwhile — retry with the current token instead of starting a second refresh, and add the test of two parallel requests whose second 401 arrives after the first refresh.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
