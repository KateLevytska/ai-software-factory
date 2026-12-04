---
name: be-errors-problem-details
description: Explains how errors flow on the fastapi-postgres stack - domain errors raised by services, one central handler that returns RFC 9457 problem details with the rule id, and narrow exception handling. Use in every backend task.
---

# Errors as problem details

Rules: BE-ERR-01 … BE-ERR-04.

## Raise domain errors

Services and repositories raise only these (BE-ERR-01):

| Error           | Status | When                                                        |
| --------------- | ------ | ----------------------------------------------------------- |
| `NotFound`      | 404    | the resource does not exist **or is not the caller's**      |
| `Forbidden`     | 403    | the caller is known but the role or assignment does not fit |
| `Conflict`      | 409    | a state or concurrency rule rejects the change              |
| `RuleViolation` | 422    | the request breaks a domain rule (period, party size …)     |

```python
# max_nights: the product's `domain.stay.maxNights`, read from its variables, never a literal
raise RuleViolation(f"A stay can last up to {max_nights} nights.", rule="BKG-INV-003")
```

## One handler

`app/core/errors.py` installs one handler for `DomainError` that returns `application/problem+json` (BE-ERR-02):

```json
{ "type": "about:blank", "title": "RuleViolation", "status": 422, "detail": "A stay can last up to <domain.stay.maxNights> nights.", "rule": "BKG-INV-003" }
```

Request validation errors (`RequestValidationError`) are answered by the same handler as a 422 problem with one entry per field: `"errors": [{ "field": "check_out", "message": "..." }]` (the field is the `loc` path after `body`/`query`). This is the one error body of the API contract (`Problem`: `type`, `title`, `status`, `detail`, `rule?`, `errors?`); the frontend shows `detail`, reads `rule`, and puts `errors` next to the form fields.

## Catch narrowly

- No bare `except:`; no `except Exception: pass` (BE-ERR-03).
- Catch `IntegrityError` only to translate a **known** named constraint (BE-ERR-04); re-raise anything else.
