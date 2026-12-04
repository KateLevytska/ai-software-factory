---
name: be-errors-problem-details
description: Explains how errors flow on the fastify-postgres stack - domain errors thrown by services, one Fastify error handler that returns RFC 9457 problem details with the rule id, validation errors as 422, and narrow catch blocks. Use in every backend task.
---

# Errors as problem details

Rules: BE-ERR-01 … BE-ERR-04.

## Throw domain errors

Services and repositories throw only these (BE-ERR-01):

| Error           | Status | When                                                        |
| --------------- | ------ | ----------------------------------------------------------- |
| `NotFound`      | 404    | the resource does not exist **or is not the caller's**      |
| `Forbidden`     | 403    | the caller is known but the role or assignment does not fit |
| `Conflict`      | 409    | a state or concurrency rule rejects the change              |
| `RuleViolation` | 422    | the request breaks a domain rule (period, party size …)     |

```ts
throw new RuleViolation(
  `A stay can last up to ${PRODUCT_CONFIG.domain.stay.maxNights} nights.`,
  RuleId.BkgInv003 // the generated enum of the domain's rules, src/core/rule-id.ts (BE-CQ-18)
);
```

## One handler

`src/core/errors.ts` installs `app.setErrorHandler` that returns `application/problem+json` (BE-ERR-02):

```json
{ "type": "about:blank", "title": "RuleViolation", "status": 422, "detail": "A stay can last up to <domain.stay.maxNights> nights.", "rule": "BKG-INV-003" }
```

Schema validation errors (`error.validation`) become a 422 problem as well, with one entry per field in `errors`:

```json
{ "type": "about:blank", "title": "ValidationError", "status": 422, "detail": "The request is not valid.", "errors": [{ "field": "checkOut", "message": "must match format \"date\"" }] }
```

Anything unknown is logged and answered with a 500 problem without internals. This is the one error body of the API contract (`Problem`: `type`, `title`, `status`, `detail`, `rule?`, `errors?`); the frontend maps it to `AppError` — `detail` is shown to the user, `rule` says which domain rule failed, `errors` go next to the form fields. Declare `Problem` for every 4xx of a route.

## Catch narrowly

- No empty `catch {}`, no `catch` that only logs (BE-ERR-03).
- Catch a database error only to translate a **known** named constraint (BE-ERR-04); rethrow anything else.
