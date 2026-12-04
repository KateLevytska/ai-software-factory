---
name: api-contract-design
description: Shows the Solution Architect how to derive the ApiContract and the data model from the approved specification - contract first, operations mapped to use cases and domain rules, error codes with the rule id, atomic rules held by storage constraints, complete operation lists on amendments. Use for Architecture and API contract and Contract amendment tasks.
---

# Designing the contract and the data model

Checked by: `contract-coverage`, `rule-enforcement`, `impact-backlog`.

The ApiContract (`contracts/openapi.yaml`) is the agreement both executors build against in parallel; the data model decides where each invariant holds under concurrency. The Factory reads `contract` and `dataModel` from your result and checks them against the approved specification and the domain package.

## Contract summary

```json
{
  "version": "1.0.0",
  "operations": [
    {
      "method": "POST",
      "path": "/bookings",
      "useCases": ["UC-2"],
      "rules": ["BKG-INV-001", "BKG-INV-002", "BKG-INV-003", "BKG-LC-001"],
      "errors": [401, 404, 409, 422]
    }
  ],
  "clientOnly": [{ "useCase": "UC-5", "reason": "Status labels are derived from the booking already loaded" }]
}
```

## Rules

1. **Contract first.** Each operation serves at least one use case; each use case is served by an operation or listed in `clientOnly` with a reason (`contract-coverage`).
2. **Rules on the server.** For every rule the specification relies on and the domain package marks **server**, at least one operation lists it in `rules` and declares the 4xx code of its violation; the error body is an RFC 9457 problem that carries the rule id (`rule-enforcement`). The ids are the domain package's (`invariants.md`); the Factory generates one `RuleId` enum from them for every layer (backend, frontend, QA), so the contract names an id and never invents one. Every 4xx and 5xx of every operation answers with the one `Problem` schema of `components.schemas`: `type`, `title`, `status`, `detail` (a sentence for the user), `rule` (the domain rule id, when one was broken) and `errors` (`[{ field, message }]` for request validation) — the frontend and QA read exactly these fields, so no operation invents its own error body.
3. **Atomic rules in storage.** A rule the package marks **atomic** (no overlapping bookings) holds through a constraint listed in `dataModel.constraints` with that rule id — an exclusion or unique constraint, never "read, check, then write".
4. **Technology** comes from the project's stack profiles. The domain package says _what_ must hold; you decide _how_ within the stack (thesis 2.3.3).
5. **Amendments** return the complete operation list and the complete data model, not a diff, so the contract summary always describes one version. Propose the backend task for a new operation in `backlog` (see `backlog-decomposition`).
6. **Versions**: bump the minor version for an added operation, the major version for a breaking change.
7. **The product, never its name.** `info.title` of `contracts/openapi.yaml` is `Product API` — the same title for every product; the documents start `# Architecture` and `# Data model` and call it "the product". Its name lives only in `identity.name` of `product.variables.yaml` (the owner renames it on the brand card), and the backend titles the running API from `PRODUCT_CONFIG.identity.name`. A value of the product in a description or in the documents is named by its variable's path (`domain.pages.hotels`, `identity.currency`), never as its number or code.

## Data model

```json
{
  "entities": [{ "name": "Booking", "fields": ["id", "roomId", "customerId", "stay daterange", "status"] }],
  "constraints": [{ "name": "ex_bookings_room_stay", "kind": "exclusion", "rules": ["BKG-INV-001"] }]
}
```
