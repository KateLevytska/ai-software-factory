# FE-CQ — Code quality

[← FE-CODE](17-code-hygiene.md) · [Index](README.md) · [FE-UI →](19-ui-patterns.md)

Stack `angular22-primeng-tailwind` · 19 rules (15 auto, 4 review). Legend and terms: [Index](README.md#legend). Sources: Clean Code for TypeScript (labs42io), Google TypeScript Style Guide, eslint-plugin-sonarjs rules; added after run-3 (cases 49–53), where the header of T-01 passed every check and the review with the smells below.

### FE-CQ-01 · auto

A closed set of identifiers — routes, API paths, roles, states, kinds — is a string **enum** with explicit values (`enum AppRoute { Search = 'search' }`), never an object `as const`, never a string-literal union (`'search' | 'bookings'`) and never a `const enum`. Objects `as const` are for texts and settings only; property names picked from a type (`Pick<T, 'a' | 'b'>`) are keys, not a set.

- **Fixed (run-3):** `APP_ROUTES = { … } as const`, `AUTH_ENDPOINTS = { … } as const`.

### FE-CQ-02 · auto

A mapping from an enum to data (a link, a label, an icon) is a constant `Record<Enum, T>` in `*.constants.ts`: the compiler then demands every value. Never a `switch` whose cases only return values, and never a `default` that hides a missing value.

- **Fixed (run-3):** `switch (principal()?.role) { case …: return { path, label }; default: return null; }` in the header.

### FE-CQ-03 · auto

No `@if` inside `@if`. What a template shows for one state is one `computed` view model (`session = computed(() => p ? { name, area } : null)`) read by one `@if`; other states are `@else if` / `@else`, a bigger branch is a child component. The one exception is the page guard of a routed page (`*-page.html`): an `@if` at the top level of its template that waits for the page's data (`@if (snapshot(); as snap) { … }`); conditions inside it are judged as if it were not there. A component that is not a page has no such exception.

- **Fixed (run-3):** `@if (principal(); as user) { @if (areaLink(); as area) { … } }`.

### FE-CQ-04 · auto

Small, flat functions: block nesting at most 2, functions nested at most 2 (a callback inside a callback is the limit; a deeper one becomes a named function), no nested ternary, at most 3 parameters (an options object beyond), cyclomatic complexity at most 10. Return early instead of nesting. In tests `describe` and `it` are the frame: one more callback inside `it` is allowed.

### FE-CQ-05 · review

No duplication: the same markup, the same set of utility classes or the same logic twice becomes one component, one constant or one helper.

- **Checks:** verbatim copies are FE-CQ-16 and repeated names, enums and texts FE-CQ-17; this rule is what they cannot see: the same logic written twice in different words.

- **Fixed (run-3):** the same link classes three times in the header.

### FE-CQ-06 · review

No dead code: no markup, branch or asset for a mode or state the product does not have (dark theme without a theme switch or a requirement). Unused exports are FE-CQ-15.

- **Fixed (run-3):** two `<img>` for a light and a dark logo, with nothing ever setting `.dark`.

### FE-CQ-07 · review

Data, not logic: what can be a table (a constant, a `Record`, a configuration) is not computed by branches. One image is one element; a resource that depends on state is chosen by a `computed`.

### FE-CQ-08 · auto

No skipped or focused tests in the code: `it.skip`, `describe.skip`, `it.only`, `xit`, `fit`.

### FE-CQ-09 · auto

A name says what it holds: `task`, `card`, `operation`, `event`, never one letter. This holds for parameters of callbacks (`tasks.filter(task => …)`), variables, and names a template declares (`@let card = card()`, `@for (task of tasks(); …)`, `@if (session(); as session)`). The only one-letter names are `i` and `j` for an index, `x` and `y` for coordinates and `_` for a parameter that is not used.

- **Fixed (run-3, case 56):** `tasks.map(t => …)`, `@let c = card()`, `(a, b) => …`.

### FE-CQ-10 · auto

Utils are pure functions: the result depends only on the arguments, and calling one changes nothing. A file in feature-local `utils/` or `shared/utils/` does not read the clock (`Date.now()`, `new Date()`), randomness (`Math.random()`), storage, the DOM, `inject()`, `fetch` or `console`, keeps no module-level `let`, and never changes its arguments (`no-param-reassign`). What changes — the time, the user, the data — comes in as an argument (`boardCard(task, { now })`). A `computed` is pure too: the current time comes from a clock signal, not `Date.now()`.

- **Fixed (run-3, case 58):** `now: Date.now()` inside the backlog's `computed`.

### FE-CQ-11 · auto

A function or method is named after what it does, so its name starts with a verb: `findReviewer`, `buildCard`, `countNights`, `isReady`, `toTask`, `onSubmit` — never `reviewerFor`, `commandsOf`, `status()`. Lifecycle hooks (`ngOnInit`) keep their names, and so do functions Angular registers by their role, named after it: guards, interceptors, resolvers and matchers (`authGuard`, `errorInterceptor`, `roomResolver`); a `computed` or a signal is a value and is named after what it holds.

- **Fixed (run-3, case 68):** `todayIn` → `getTodayIn`, `stayRangeError` → `findStayRangeError`.

### FE-CQ-12 · auto

No magic numbers: a number in an expression is a named constant, a setting in a `*.config.ts`, or an enum member (`HttpStatus.Created`, `ISO_DATE_LENGTH`). `-1`, `0`, `1` and `2`, array indexes, default values and the members of an enum are fine. Specs state their expectations as numbers: there the number is what is checked. Enforced by `@typescript-eslint/no-magic-numbers`.

- **Fixed (run-3 review, case 65):** `toISOString().slice(0, 10)` in `addDays`.

### FE-CQ-13 · auto

Encapsulation: class members are `private` or `protected` unless another class reads them, and `readonly` unless they are reassigned; the template reads `protected` members. Nobody outside sets a class's state: a service keeps a private `signal` and exposes `.asReadonly()` or a `computed`; a public field is `readonly`. No `public` keyword (it is the default). Enforced by `checks` (public mutable fields, public writable signals) and ESLint (`explicit-member-accessibility: no-public`, `prefer-readonly`).

### FE-CQ-14 · review

A base class only where a component or service is meant to be extended. An abstract base holds what every variant shares and declares what each must supply; each child implements only what differs. Example: an abstract `BaseTable<T>` with sorting, paging and the empty state, and children that supply their columns and row template. Without such an extension point, shared behaviour is a util, a service or composition (a child component, a directive); two similar services alone do not call for a base class.

### FE-CQ-15 · auto

No unused exports: whatever a file exports, another file uses — a component, a template, a test or an entry point such as `main.ts`. What only its own file uses is not exported; what nobody uses is deleted. An export that a later task will use (a service before its screen) carries `// TODO(<task id>): <what will use it>` right above it and passes until that task uses it; that task removes the TODO. A TODO whose export is used already is reported.

### FE-CQ-16 · auto

No copied code: one run of at least 40 tokens over 4 lines in two places of `src/app` (35 tokens over 3 lines in templates) — in two files or twice in one — becomes one component, helper or constant. The check reads the whole app except specs and the generated API models, reports the copy on both files and blocks the task that changed one of them.

### FE-CQ-17 · auto

One name, one definition: a name the app exports is defined in one file; an enum never repeats the values of another enum, the generated API enums included (use the generated `Role`, not a copy); a sentence a user reads — a message, a label, a hint — is written once, in a constant.

### FE-CQ-18 · auto

No dark mode without a theme switch: no Tailwind `dark:` variant in a template or a class and no `.dark` selector in a style sheet, until the app has a theme switch (`core/theme/theme-switch*`). The mechanical part of FE-CQ-06: markup for a mode the product does not have.

### FE-CQ-19 · auto

A value the product's variables hold is read from the generated `PRODUCT_CONFIG` (`product.config.ts`), never written again: a setting named like a variable (`maxNights`, `currency`, `calendarMonths`), or holding its value under a name that shares a word with it (`pageSize: 10` beside `domain.pages.staff`), is a second home that drifts (DEF-VAR-01).

- **Why:** run-8: the backend's default currency was EUR while the owner chose UAH; the photo limit was 5 MB in one place and 2 MB in another.

### FE-CQ-20 · auto

A domain rule is named only through the generated `RuleId` (`core/config/rule-id.enum.ts`, from the domain's invariants.md): a text by rule is `{ [RuleId.BkgLc002]: '…' }`, never the string `'BKG-LC-002'` (specs may name it in their titles). And no service holds `environment.apiBaseUrl`: the interceptor adds it (FE-DATA-04).

- **Why:** run-8 F3: `'BKG-LC-002'` in two configs and other rule ids in feature configs; 14 services each held a `baseUrl`.

---

[← FE-CODE](17-code-hygiene.md) · [Index](README.md) · [FE-UI →](19-ui-patterns.md)
