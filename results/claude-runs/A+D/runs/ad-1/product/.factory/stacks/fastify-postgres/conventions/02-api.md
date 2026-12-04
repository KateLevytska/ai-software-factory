# BE-API — HTTP API

[← BE-STRUCT](01-structure.md) · [Index](README.md) · [BE-DATA →](03-data.md)

Stack `fastify-postgres` · 5 rules (4 auto, 1 review). Legend and terms: [Index](README.md#legend).

### BE-API-01 · auto

`routes.ts` talks HTTP only. It does not import `kysely`, `pg` or the feature's `repository.ts`; it calls the service.

- **Fixed:** reference routers called repositories directly in several endpoints, so validation rules were skipped on those paths.

### BE-API-02 · auto

Every route declares `schema.response` with each status code it sends; a `POST` declares its success code as the contract defines it: `201` when it creates a resource, `200` or `204` when it does not (sign-in, a confirmation, sign-out). The OpenAPI document is generated from these schemas (`@fastify/swagger`) and compared with the contract.

### BE-API-03 · auto

Every input is validated by a schema: `PUT`/`PATCH` and every handler that reads `request.body` declare `schema.body` (a `POST` without a request body in the contract declares none), paths with `:params` declare `schema.params`, and a handler that reads `request.query` declares `schema.querystring`. Handlers never parse input by hand.

E-mail format is validated independently by the API, including sign-in. Apply the product's agreed reusable regular expression (or a schema constraint enforcing that same format); a plain string or a maximum length alone is insufficient. Malformed e-mail returns 422 with an `email` field error. Preserve reference password constraints unless an explicit owner-approved change replaces them; synchronize the contract and implementations rather than silently widening or narrowing accepted inputs.

### BE-API-04 · auto

Paths, methods, parameters, success codes and declared error codes match `ApiContract` exactly (`checks/api-contract.mjs`, gate `api-contract`). A missing endpoint or field is a handback to `solution-architect`, never an improvisation.

### BE-API-05 · review

Collection endpoints are paginated (`limit` ≤ 100, `offset` or cursor) and have a stable order.
