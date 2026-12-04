---
name: be-project-structure
description: Explains where backend code goes on the fastify-postgres stack - feature folders, the routes/service/repository split, core modules, the app factory and native TypeScript on Node. Use whenever a backend task adds or moves a module.
---

# Backend project structure

Rules: BE-STRUCT-01 … BE-STRUCT-04, BE-SEC-03, BE-DATA-07. The full tree is in `conventions/01-structure.md`.

## One feature, one folder

```
src/features/bookings/
  routes.ts       # HTTP: schema → one service call → reply
  schemas.ts      # TypeBox schemas and Static<> types
  service.ts      # use cases; owns the transaction
  repository.ts   # queries; receives the executor
  errors.ts       # optional: feature-specific DomainError subclasses
```

Nothing else lives in a feature folder (BE-STRUCT-01). A helper used by one feature goes into its `service.ts` as a non-exported function; used by two features, it moves to `src/core/` without feature names (BE-STRUCT-04).

## Dependencies point one way

```
routes ──▶ service ──▶ repository ──▶ core/db-schema (table types)
   │           │
   ▼           ▼
schemas     core (errors, clock, config, db, security)
```

- `core/` never imports a feature (BE-STRUCT-02).
- Another feature is used only through its service: `import { getRoom } from '../rooms/service.ts'` (BE-STRUCT-03).
- No import cycles: two files never import each other, directly or through others (BE-STRUCT-05). What both need moves to a file they both import; `import type` does not count. A re-export (`export … from`) counts as the file it re-exports.
- Only `core/config.ts` reads `process.env` (BE-SEC-03); only `core/db.ts` creates the pool and `Kysely` (BE-DATA-07).

## Dependencies are passed, not imported

`buildApp(overrides: Partial<Deps> = {})` in `src/app.ts` builds the `Deps` (`{ config, db, clock }`) and takes any of them from `overrides` (tests pass their own clock or database; `api-contract.mjs` calls it with none) and decorates the Fastify instance; routes take them from the app and pass them to services as arguments. No module-level singletons outside `server.ts`.

## What an installation needs

Data that must exist before anyone uses the product — the first admin account, reference data — is created by a step of `scripts/setup.ts` (`npm run setup`), never by a migration and never by hand. The Factory runs it after every `npm run migrate` in the running product, so a step creates only what is missing. Its settings (`ADMIN_EMAIL`, `ADMIN_PASSWORD`) are read in `core/config.ts` (BE-SEC-03).

## Files and e-mail behind interfaces

Two things the product will move to an outside service later sit behind one interface in `src/core/`, with an implementation chosen by the config:

- `file-storage.ts` — `FileStorage` (`put(key, bytes, contentType)`, `remove(key)`, `urlOf(key)`): the local disk now (`FILES_DIR`, served by the API's media route `GET /media/{key}`), an S3 bucket later. The database keeps the key (`photos/hotels/12/1.webp`), never a full URL; `urlOf` builds an **absolute** URL from an absolute `FILES_BASE_URL`, the public base of that route (`http://localhost:3000/media` locally, `https://<host>/api/media` behind the `/api` prefix, the bucket's address later): the key is appended to the base's own path, never `new URL('/media', base)`, which drops `/api`, so moving to S3 is a change of config, not of data, and the web client on another origin loads the image as it comes. A relative base (`/files`) is refused at start: the browser would load it from the site's origin, a broken image.
- `mailer.ts` — `Mailer` (`send({ to, subject, text })`): until a mail service is connected, the stub writes the e-mail to the log and keeps the latest ones in memory for `GET /test/mails?to=` (only with `ENABLE_TEST_SUPPORT=1`), so black-box tests read codes and notifications.

Services receive both through `deps`, like the clock; no feature imports an SDK.

## Test support

Operations for tests and QA only (creating a test user, reading the e-mails, resetting a counter) live in `src/features/test-support/`, all under the one prefix `/test/` the contract names (`/test/users`, `/test/clock`, `/test/cleanup`, `/test/sweep`), and are registered only when the skeleton's switch is on: `ENABLE_TEST_SUPPORT=1` (`config.enableTestSupport`). Keep that name and that value: the Factory's running product and the QA suites turn test support on with exactly them, and a renamed switch or a check for `'true'` leaves QA with 404 on every seeding call.

Test support deletes what it lets tests make, for good — rows and files, never a "removed" mark:

- `POST /test/cleanup` with the ids a test made (`{ hotels, rooms, bookings, users, photos }`, each optional): deletes them with every row that depends on them and their files in `FileStorage`, in one transaction per kind, children first; unknown ids are ignored.
- `PUT /test/clock` with `{ now }` sets what the `Clock` returns, `DELETE /test/clock` gives it back to the real time: services read today only from `deps.clock` (BE-DATA), so a rule about today is testable from outside.
- `POST /test/sweep`: deletes, batch by batch, everything marked as test data — names starting with `QA ` (the constant `TEST_NAME_PREFIX`), e-mails of the test domain (`TEST_EMAIL_DOMAIN`) — with what depends on it and its files, and answers the count of each kind; data without the mark is never touched.
- Tests with `app.inject`: after the cleanup and after the sweep the rows and the files are gone, unmarked data stays, and without the switch both routes are 404.

## Native TypeScript

Node 24 runs the TypeScript with `--experimental-transform-types`: relative imports carry `.ts`, `import type` for types, closed sets are `enum`s (BE-CQ-01); no parameter properties, no namespaces. There is no build step; `tsc --noEmit` only type-checks.
