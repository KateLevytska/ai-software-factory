# Sandbox — `fastify-postgres`

Reference backend of the stack profile `factory/stacks/fastify-postgres`. It is **not** a product: it shows what code the Backend Agent must produce (38 conventions, `be-*` skills) and is the test bed on which the Factory's backend gates run for real.

It implements the hotel part of [`contracts/openapi.yaml`](../contracts/openapi.yaml): `GET /room-offers` (task B-01, the API the frontend sandbox calls), `POST /bookings` (B-02) with BKG-INV-001 guaranteed by a PostgreSQL exclusion constraint, sandbox sign-in `POST /auth/guest-token`, and `POST /test-support/rooms` for per-test data.

TypeScript runs directly on Node 24 (no build step), like the Factory's orchestrator.

## Run

```bash
cp .env.example .env
npm install             # first time: creates package-lock.json (then `npm ci`)
npm run db:up           # PostgreSQL 17 in Docker: databases hotel and hotel_test
npm run migrate         # schema + demo rooms
npm run dev             # http://localhost:3000, OpenAPI from the route schemas
```

## Gates of the Backend Agent, by hand

```bash
npm run lint && npm run typecheck && npm run format:check
npm run migrate:check   # latest → down to zero → latest on hotel_test
npm run test:ci         # Vitest against hotel_test, coverage/coverage-final.json
npm run check:conventions
npm run check:contract  # generated OpenAPI vs contracts/openapi.yaml
```

Or all of them through the Factory: `node ../apps/orchestrator/src/validate.ts --no-frontend --backend . --contract ../contracts/openapi.yaml`.

## With the frontend sandbox

Point the frontend sandbox's `environment.apiBaseUrl` at `http://localhost:3000`; CORS allows `CORS_ORIGIN` (default `http://localhost:4200`).
