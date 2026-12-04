# BE-ERR — Errors

[← BE-MIG](04-migrations.md) · [Index](README.md) · [BE-SEC →](06-security.md)

Stack `fastapi-postgres` · 4 rules (2 auto, 2 review). Legend and terms: [Index](README.md#legend).

### BE-ERR-01 · auto

Services and repositories raise domain errors from `core/errors.py` (`NotFound`, `Conflict`, `Forbidden`, `RuleViolation`) and never `HTTPException`. HTTP status codes exist only in routers and in the central handlers.

### BE-ERR-02 · review

One handler maps domain errors to RFC 9457 problem details (`type`, `title`, `status`, `detail`, plus `rule` with the domain rule id when one applies): `NotFound` 404, `Forbidden` 403, `Conflict` 409, `RuleViolation` 422.

- **Fixed:** the reference returned the capacity message for unrelated validation errors.

### BE-ERR-03 · auto

No bare `except:` and no `except Exception:` whose body only passes or logs. Catch the narrowest exception and translate or re-raise it.

- **Fixed:** in the reference a lead-time check raised inside `try/except Exception: pass` and silently did nothing.

### BE-ERR-04 · review

`IntegrityError` from a named constraint is translated into the domain error of the rule it guards (e.g. the exclusion constraint of BKG-INV-001 → `Conflict`), never surfaced as 500.
