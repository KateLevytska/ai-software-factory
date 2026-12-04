---
name: spec-writing
description: Shows the Product Analyst how to write a Product Specification the Factory can check - goals, roles, use cases with actors and observable acceptance statements, the domain rules each relies on, rules excluded with a reason, and out of scope. Use for Product specification and Requirement clarification tasks.
---

# Writing a Product Specification

Checked by: `spec-completeness`, `ac-testability`.

The specification is the first artifact of the product baseline (thesis 2.5.1). Every later task builds on it, so it is data first and prose second: the Factory reads `specification` from your result; `docs/product/specification.md` is the human-readable view of the same content.

## Structure

```json
{
  "goals": ["Guests find a free room for their dates and book it without double bookings"],
  "roles": ["GUEST", "CUSTOMER", "RECEPTIONIST", "ADMIN"],
  "useCases": [
    {
      "id": "UC-2",
      "title": "Book a stay",
      "actor": "CUSTOMER",
      "acceptance": [
        "A booking for a free stay is created in state CONFIRMED and belongs to the customer",
        "A booking that overlaps an active booking of the room is rejected with the rule id"
      ],
      "rules": ["BKG-INV-001", "BKG-INV-002", "BKG-LC-001"]
    }
  ],
  "outOfScope": ["Payments", "Channel managers"],
  "notApplicableRules": [{ "ruleId": "BKG-EVT-001", "reason": "No other system consumes booking events in the first release" }]
}
```

## Rules

1. **Use cases**: ids `UC-1`, `UC-2` …; the actor is one of `roles`; at least one acceptance statement each.
2. **Domain rules**: list in `rules` every invariant of the domain package the use case relies on, by id. Do not restate the rule; the package owns its wording.
3. **Completeness**: every rule of the package is either relied on by some use case or listed in `notApplicableRules` with a reason. The `spec-completeness` gate fails otherwise — an unhandled rule is how double bookings reach production.
4. **Testable statements**: describe what an observer sees — a state, a status code, a message, a number. "Fast", "easy", "intuitive", "appropriate", "etc." fail `ac-testability`.
5. **Out of scope** is never empty: saying what the product does not do prevents silent scope growth.
6. **Product settings** (lead time, booking window, page sizes) are the product's variables (`domain.stay.windowDays`, `domain.pages.hotels`; skill `factory-defaults` → DEF-VAR-02); the brief and `domain-mapping.md` name them by those paths. Their values are in `product.variables.yaml`, the product's own and its overrides of the domain's defaults (`overrides.domain`): the `factory-defaults` table shows only the defaults. The roles are the specification's own; the contract's `Role` carries them. If one is missing, ask the owner in `questions` (they stop the run and become decisions); do not invent it. `openQuestions` holds only technical proposals. **Technical values** (formats, lengths, passwords, sign-in security, sessions, form fields) are never settings: take them from `factory-defaults` and cite the entry and the variable in the acceptance statement (`… from accounts.password.minLength to accounts.password.maxLength characters with … (DEF-ACC-02)`).
7. **Values by their variable, the product by no name.** An acceptance statement names a value by its variable's path — "a page of `domain.pages.hotels` hotels", "a stay of more than `domain.stay.maxNights` nights is rejected" — never by its number: the owner may change it at a gate, and every layer and QA read it from `PRODUCT_CONFIG`. The documents and the result call the product "the product" (`# Product Specification`) and never spell its name: it lives only in `identity.name` of `product.variables.yaml`, renamed on the brand card.
8. **Where each role works**: for every role that signs in, a use case names the page it signs in on and the area it lands in after sign-in (a path such as `/account` or `/admin`), and where an expired session leads. The frontend builds its routes, guards and the 401 redirect from these statements; without them the frontend agent has to ask.

- **Prices and the currency.** The currency is the owner's decision (DEF-PRC-01): ask it in `questions` when `product.variables.yaml` does not name it yet (`identity.currency`), and write an AC "in the product's currency", never with a symbol, word or code (₴, грн, EUR). The answer is the product's variable `identity.currency`.

## Requirement clarification

A task of this kind carries a handback in AC-1 (an ambiguous or conflicting AC of another task). Return the whole updated `specification`: change only what resolves the handback, and say in `summary` which use case changed and how. The task that handed back is re-run with your summary in its context.
