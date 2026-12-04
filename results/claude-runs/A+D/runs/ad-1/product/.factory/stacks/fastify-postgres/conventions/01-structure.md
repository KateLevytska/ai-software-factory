# BE-STRUCT — Project structure

[Index](README.md) · [BE-API →](02-api.md)

Stack `fastify-postgres` · 5 rules (4 auto, 1 review). Legend and terms: [Index](README.md#legend).

```
backend/
  package.json | package-lock.json | tsconfig.json | eslint.config.js | .prettierrc | vitest.config.ts   # protected
  docker-compose.yml           # PostgreSQL for local runs and tests
  src/
    app.ts                     # buildApp(overrides: Partial<Deps> = {}): plugins, error handler, OpenAPI, feature routes
    server.ts                  # loads config, listens
    core/                      # app-wide, no feature knowledge
      config.ts                # loadConfig(): the only reader of process.env
      db.ts                    # the one pg Pool and Kysely<Database>
      db-schema.ts             # table types of the whole database (one place, like the migrations)
      errors.ts                # DomainError hierarchy + problem-details handler
      clock.ts                 # Clock: today and now in a given zone (testable time)
      security.ts              # tokens, principal, requireRole()
      file-storage.ts          # FileStorage: local disk now, S3 later; the database keeps keys
      mailer.ts                # Mailer: the logging stub until a mail service is connected
      outbox.ts                # the worker that delivers booking events after the commit
      rule-id.ts               # generated: RuleId, the domain's rules (BE-CQ-18)
      http-status.ts           # HttpStatus: the status codes by name
      deps.ts                  # Deps: config, db, clock — what buildApp passes to the routes
      product.config.ts        # generated: PRODUCT_CONFIG, the product's variables
    features/<feature>/
      routes.ts                # HTTP only: schema, one service call, reply
      schemas.ts               # TypeBox request/response schemas and their Static types
      service.ts               # use cases, owns the transaction
      repository.ts            # queries on one aggregate, never starts or ends a transaction
      errors.ts                # optional: feature-specific DomainError subclasses
  migrations/NNNN_<slug>.ts    # Kysely migrations: up() and down()
  scripts/migrate.ts           # latest | down | check
  scripts/setup.ts             # what an installation needs besides the schema (a first account); SETUP_STEPS, safe to rerun
  scripts/test-database.ts     # protected: the database the tests run on
  test/
    support/                   # app, database and clock helpers
    features/<feature>/<topic>.test.ts
```

Code runs as TypeScript directly on Node 24 (`node --experimental-transform-types`, no build step): relative imports carry the `.ts` extension. The flag also transforms `enum`, so closed sets are enums (BE-CQ-01); parameter properties and namespaces stay out.

### BE-STRUCT-01 · auto

A feature folder `src/features/<feature>/` contains only `routes.ts`, `schemas.ts`, `service.ts`, `repository.ts` and `errors.ts`. Anything else belongs to another feature or to `core/`.

- **Fixed:** the reference keeps routers, services and repositories in three top-level folders, so one feature is spread over `routers/`, `services/`, `repositories/`, `models/` and `schemas/`.

### BE-STRUCT-02 · auto

`src/core/` never imports from `src/features/`.

- **Fixed:** the reference's `utils/` imported services and repositories, creating import cycles.

### BE-STRUCT-03 · auto

A feature uses another feature only through that feature's `service.ts`; its routes, repository and schemas stay private.

### BE-STRUCT-04 · review

Code moves to `core/` only when a second feature needs it, and then without feature names in it.

### BE-STRUCT-05 · auto

No import cycles in `src/`: two files never load each other, directly or through other files. Move what they share into a file both import. Type-only imports (`import type`, `{ type X }`) load nothing and do not count. BE-STRUCT-02 and BE-STRUCT-03 read the same import graph: an import resolves through `tsconfig.json` aliases, and a barrel (`export … from`) counts as the files it re-exports.
