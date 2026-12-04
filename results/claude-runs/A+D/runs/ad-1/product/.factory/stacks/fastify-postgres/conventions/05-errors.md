# BE-ERR — Errors

[← BE-MIG](04-migrations.md) · [Index](README.md) · [BE-SEC →](06-security.md)

Stack `fastify-postgres` · 4 rules (2 auto, 2 review). Legend and terms: [Index](README.md#legend).

### BE-ERR-01 · auto

Services and repositories throw domain errors from `src/core/errors.ts` (`NotFound`, `Conflict`, `Forbidden`, `RuleViolation`) and never touch HTTP: no import from `fastify`, no `reply.`, no status codes. HTTP exists only in `routes.ts` and the central error handler.

### BE-ERR-02 · review

One error handler maps domain errors to RFC 9457 problem details (`type`, `title`, `status`, `detail`, plus `rule` with the domain rule id when one applies): `NotFound` 404, `Forbidden` 403, `Conflict` 409, `RuleViolation` 422; schema validation errors become 422 problems too.

- **Fixed:** the reference returned the capacity message for unrelated validation errors.

### BE-ERR-03 · auto

No swallowed errors: no empty `catch {}`, and no `catch` whose body only logs. Catch the narrowest case and translate or rethrow it.

- **Fixed:** in the reference a lead-time check raised inside `try/except Exception: pass` and silently did nothing.

### BE-ERR-04 · review

A database error from a named constraint (`23P01` exclusion, `23505` unique, `23514` check) is translated into the domain error of the rule it guards (the exclusion constraint of BKG-INV-001 → `Conflict`, a check → `RuleViolation`), never surfaced as 500. A deadlock or a serialization failure (`40P01`, `40001`) is retried; still there after the last attempt, it is a `Conflict` that asks to try again.
