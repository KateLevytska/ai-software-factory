---
name: fe-contract-mocks
requires:
  - fe-data-access
  - fe-http-interceptors
description: Shows how the frontend runs on mocks of the API contract while its backend is not ready (test mode) - typed mock responses built from contracts/openapi.yaml, one mock interceptor, a `mock` configuration that the production build never contains. Use when the task says the backend is not ready yet.
---

# Contract mocks (test mode)

Rules: FE-DATA-07, FE-DATA-01 … FE-DATA-04.

The Factory puts a frontend task in test mode when a backend task it needs is not done. You still build the real screens and services against the real endpoints (FE-DATA-02, FE-DATA-03); only the answers come from mocks until the backend exists.

## Pieces

| Piece              | Where                                                                                                                          | What                                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Mock responses     | `src/mocks/<area>.mocks.ts`                                                                                                    | One `<Area>Mocks` record per endpoint area: request method + path → response, typed by `shared/api/generated/api-models` |
| Mock interceptor   | `core/http/mock.interceptor.ts`                                                                                                | Answers API requests that have a mock (`of(new HttpResponse({ status, body }))`), passes every other request to `next`   |
| Mock configuration | `environments/environment.mock.ts`, `angular.json` → `configurations.mock` (`fileReplacements`), `package.json` → `start:mock` | `useMocks: true`; `app.config.ts` adds the interceptor first only when `environment.useMocks`                            |

Create the configuration once, if the product does not have it yet; later tasks only add mocks.

## Mocks from the contract

- Read the operations of your task in `contracts/openapi.yaml`: path, method, request body, every response.
- A response with `examples`/`example` in the contract uses it as it is. Otherwise build a value valid against the schema: required fields present, enums from the generated enums, formats respected (date, email, uuid), arrays of 2–3 items, ids that match between list and detail.
- Mock the error answers your screen handles (`400`/`422` with the contract's problem body, `401`, `404`), selected by a clear trigger (an id like `missing`, an email like `taken@example.com`), so the error states can be seen too.
- Path parameters: match the path with a pattern from the endpoint enum, not a copied string.
- Writes (`POST`/`PUT`/`PATCH`/`DELETE`) answer as the contract says; they need not change later reads.

## Don't

- Import anything from `mocks/` outside the mock interceptor.
- Mock data inside services or components, or `if (environment.useMocks)` in feature code.
- Invent fields or endpoints the contract does not have: a missing operation is a handback to the architect.
- Put the interceptor in the default or production configuration.

## Tests

Specs keep using `HttpTestingController` (see `fe-testing-services`), not the mocks. Check the screens yourself with `npm run start:mock` and name it in your result: which operations are mocked, and which backend tasks they wait for.

## Checklist

- [ ] Every operation the task calls has a mock built from the contract, typed by the generated models.
- [ ] Error answers the screen handles are mocked behind clear triggers.
- [ ] The interceptor is registered only in the `mock` configuration; app code never imports `mocks/`.
- [ ] `npm run start:mock` shows the screens working.
