# BE-CQ — Code quality

[← BE-CODE](08-code-hygiene.md) · [Index](README.md)

Stack `fastify-postgres` · 17 rules (13 auto, 4 review). Legend and terms: [Index](README.md#legend). Sources: Clean Code for TypeScript (labs42io), Google TypeScript Style Guide, eslint-plugin-sonarjs rules; added after run-3 (cases 49–53): the stack had rules for layers, data and security but none for how TypeScript is written.

### BE-CQ-01 · auto

A closed set of identifiers — states, roles, kinds, error codes — is a string `enum`: `export enum BookingStatus { Confirmed = 'CONFIRMED', Cancelled = 'CANCELLED' }`, used by member (`BookingStatus.Confirmed`), never by its string. Not a string-literal union (`'CONFIRMED' | 'CANCELLED'`), not a tuple `as const` read as `(typeof X)[number]`, not an object `as const` that maps names to the same strings. Objects `as const` are for settings and texts only. A TypeBox schema takes the enum: `Type.Enum(BookingStatus)`. Migrations keep their SQL literals: they are history.

- **Fixed (run-3):** the rule asked for an `enum`, which the type-stripping runtime (`erasableSyntaxOnly`) refused; it first became a union tuple.
- **Fixed (run-3 review, case 66):** the backend now runs with `node --experimental-transform-types`, so the closed sets are enums again, as in the frontend and the Factory.

### BE-CQ-02 · auto

A mapping from an enum to data (a status code, a message, a column) is a constant `Record<Enum, T>`: the compiler then demands every value. Never a `switch` whose cases only return values; a `switch` with behaviour per case is exhaustive (`@typescript-eslint/switch-exhaustiveness-check`), without a `default` that hides a missing value.

### BE-CQ-03 · auto

Small, flat functions: block nesting at most 2, functions nested at most 2 (a callback inside a callback is the limit; a deeper one becomes a named function), no nested ternary, at most 3 parameters (an options object beyond), cyclomatic complexity at most 10. Return early instead of nesting. In tests `describe` and `it` (or `test`) are the frame: one more callback inside the test is allowed.

### BE-CQ-04 · auto

No skipped or focused tests: `it.skip`, `describe.skip`, `it.only`, `it.todo`.

### BE-CQ-05 · review

No duplication: the same query, validation or mapping twice becomes one function in the feature (or in `src/core/` when two features need it).

- **Checks:** verbatim copies are BE-CQ-15 and repeated names, enums and texts BE-CQ-16; this rule is what they cannot see: the same query, validation or mapping written twice in different words.

### BE-CQ-06 · review

No dead code: no branches for cases the contract does not have and no parameters kept "for later". Unused exports are BE-CQ-14.

### BE-CQ-07 · review

Data, not logic: what can be a table (a `Record`, a constant, a schema) is not computed by branches; services read as the use case they implement.

### BE-CQ-08 · auto

A name says what it holds: `booking`, `room`, `row`, `session`, never one letter, also in callbacks (`rows.map(row => …)`). The only one-letter names are `i` and `j` for an index, `x` and `y` for coordinates and `_` for a parameter that is not used.

### BE-CQ-09 · auto

Functions that compute — validation, mapping, rules, prices, dates — are pure: the result depends only on the arguments and calling one changes nothing outside it. Time comes from the `Clock` passed in as `now` (BE-DATA-05), randomness from `node:crypto` in `src/core/` — never `Math.random()`; arguments are never changed (`no-param-reassign`); no module-level `let`. Input and output (database, mail, HTTP) stay in repositories, `core/` and route handlers.

### BE-CQ-10 · auto

A function or method is named after what it does, so its name starts with a verb: `findBooking`, `computeTotal`, `countNightsBetween`, `registerBookingRoutes`, `isFree` — never `totalFor`, `principalOf`, `bookingRoutes`. A migration's `up` and `down` keep their names.

- **Fixed (run-3, case 68):** `totalFor` → `computeTotal`, `bookingRoutes` → `registerBookingRoutes`, `fixedClock` → `createFixedClock`.

### BE-CQ-11 · auto

No magic numbers: a number in an expression is a named constant, a default of `core/config.ts`, or an enum member (`HttpStatus.Created`, `CENTS_PER_UNIT`). `-1`, `0`, `1` and `2`, array indexes, default values and enum members are fine; response schemas keep their numeric keys (`{ 201: Booking }`). Tests state their expectations as numbers. Enforced by `@typescript-eslint/no-magic-numbers`.

- **Fixed (run-3 review, case 65):** status codes in the domain errors and `reply.code(201)`, the config defaults, cents in the total, the report column width of `scripts/migrate.ts`.

### BE-CQ-12 · auto

Encapsulation: class members are `private` or `protected` unless another module reads them, and `readonly` unless reassigned; a public field is `readonly`, state changes go through methods. No `public` keyword. Enforced by `checks` (public mutable fields) and ESLint (`explicit-member-accessibility: no-public`, `prefer-readonly`).

### BE-CQ-13 · review

Each kind of code has one place: logic in `service.ts`, queries in `repository.ts`, shared pure functions in `src/core/` (one topic per file, no state), settings and their defaults in `core/config.ts`. A base class only where a kind of code is meant to be extended: an abstract class holds the common steps with `protected` members and declares what each subclass supplies, and the subclasses implement only that (`DomainError` and its subclasses are the model). Otherwise steps that repeat (paging, a transaction around a write, mapping a constraint to a domain error) are one function in the feature or in `src/core/`.

### BE-CQ-14 · auto

No unused exports: whatever a file in `src/` exports, another file uses — a route, a service, a test, a script or the entry point (`server.ts`). What only its own file uses is not exported; what nobody uses is deleted. An export that a later task will use (a repository function before its endpoint) carries `// TODO(<task id>): <what will use it>` right above it and passes until that task uses it; that task removes the TODO. A TODO whose export is used already is reported.

### BE-CQ-15 · auto

No copied code: one run of at least 40 tokens over 4 lines in two places of `src/` — in two files or twice in one — becomes one function in the feature, or in `src/core/` when two features need it. The check reads all of `src/`, reports the copy on both files and blocks the task that changed one of them.

### BE-CQ-16 · auto

One name, one definition: a name `src/` exports is defined in one file, except the files of one feature (its route, service and repository may each have `listRooms`); an enum never repeats the values of another enum; a sentence a client reads — an error message, a schema description — is written once, in a constant.

### BE-CQ-17 · auto

A value the product's variables hold is read from the generated `PRODUCT_CONFIG` (`product.config.ts`), never written again: a setting named like a variable (`maxNights`, `currency`, `calendarMonths`), or holding its value under a name that shares a word with it (`pageSize: 10` beside `domain.pages.staff`), is a second home that drifts (DEF-VAR-01).

- **Why:** run-8: the backend's default currency was EUR while the owner chose UAH; the photo limit was 5 MB in one place and 2 MB in another.

### BE-CQ-18 · auto

A domain rule is named only through the generated `RuleId` (`src/core/rule-id.ts`, from the domain's invariants.md): `throw new RuleViolation(text, RuleId.BkgInv003)`, never the string `'BKG-INV-003'` (tests may name it in their titles).

- **Why:** run-8 B3: `'BKG-INV-003'` ×8, `'BKG-DESK-001'` ×8 written by hand; nothing told a typo from a rule.

### BE-CQ-19 · auto

A route's path is a member of its feature's route enum (`<Feature>Route.Item = '/hotels/:id'`), never a string written into `api.get(…)`; the enum is the contract's path in Fastify's form.

- **Why:** run-8 B1: 53 route paths as strings, while the frontend named its endpoints by enum; the owner's decision of 23.11: backend endpoints are enums too.

---

[← BE-CODE](08-code-hygiene.md) · [Index](README.md)
