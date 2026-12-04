---
name: backlog-decomposition
description: Shows how to decompose an approved specification and ApiContract into backlog tasks the orchestrator can schedule - one role and kind of work per task, testable AC, domain rules, covered use cases, implemented operations, dependencies and a QA task that verifies the others. Use for Backlog decomposition and for the impact analysis of a contract amendment.
---

# Decomposing the baseline into a backlog

Checked by: `backlog-graph`, `backlog-coverage`, `ac-testability`.

After a human approves your `backlog`, the orchestrator creates one task per item (thesis 2.5.1: Product Idea → Specification → Architecture → Decomposition → Backlog). Items are data; the gates `backlog-graph` and `backlog-coverage` check them before anyone sees them.

## One item

```json
{
  "id": "B-02",
  "title": "Create a booking without overlaps",
  "description": "Backend endpoint that books a free room for a customer and confirms it at once. Two bookings of one room never overlap, even for two requests at the same moment: the database enforces it.",
  "role": "backend-agent",
  "kind": "Write endpoint",
  "dependsOn": ["B-01"],
  "acceptanceCriteria": [
    { "id": "AC-1", "text": "POST /bookings creates a CONFIRMED booking owned by the customer (201)" },
    { "id": "AC-2", "text": "An overlapping stay is rejected with 409, also for two concurrent requests" }
  ],
  "domainRules": ["BKG-INV-001", "BKG-LC-001"],
  "gate": null,
  "covers": ["UC-2"],
  "operations": ["POST /bookings"]
}
```

## Rules

**Decisions first.** Read the decisions of the product owner in your prompt. Each one that changes behaviour must have an acceptance statement in the specification before a task relies on it: add the missing statements to their use cases, write the updated `docs/product/specification.md` and return the updated `specification` in the same result. A task's AC never comes from a decision alone.

1. **A description a person understands.** `description` says in 1–3 plain sentences what the user or the system gets, which use case it serves and what stays out. The human who approves the backlog decides by it; the agent reads it before the AC. Not a copy of the title or the AC.

2. **One role, one kind of work.** `kind` is a row of the role's stack skill index (`be-skill-index`, `fe-skill-index`, `qa-skill-index`): the Context Builder selects the task's skills by it. An unknown kind fails `backlog-graph`. A bug fix names the kind of code it fixes in brackets — `Bug fix (Write endpoint)`, both parts rows of the index — so the fix gets the skills of that code too. A task whose work spans more rows lists them in `additionalKinds`, so the agent gets their skills too: a sign-in form posts credentials, so it is `Form` plus `["Writing data (create / update / delete)"]`; a screen that lists bookings is `New routed screen` plus `["Reading data from the API"]`. `kind` stays the main row; every additional kind is a row of the same index.
3. **Ids** are new and stable: `B-nn` backend, `F-nn` frontend, `Q-nn` QA (product analyst `P-nn`, architect `A-nn`, designer `D-nn`). AC ids restart at `AC-1` in every task.
4. **Coverage** (`backlog-coverage`): every use case is in some item's `covers`; every operation of the approved contract is in some backend item's `operations`; every domain rule a use case relies on is carried by some item's `domainRules`. The gate checks use cases, operations and rules, not items: a foundation item that serves no single use case (theme and layout shell, database schema) has an empty `covers` and passes. Never ask the product owner how a gate of the Factory behaves; `questions` are for product decisions only.
5. **Dependencies** form an acyclic graph. A client task that reads an operation depends on the backend task that implements it; the contract lets both run in parallel otherwise (thesis 2.4.2). **Verifiable when done**: QA checks every task from outside as soon as it is done, so each AC must be checkable with what the task and its dependencies deliver. An AC that needs a signed-in user depends on the task that implements the test-support user creation (`POST /test/users`) or registration; otherwise move the AC to the task that makes it checkable.
6. **Shared code has one owner.** When two tasks of one role need the same piece of code — the check of a stay (BKG-INV-003), the nights of a stay, a block of field errors — the earlier task writes it and says so in its description, and the later one depends on it and reuses it. Two tasks that both carry a rule and may run in parallel are noted by `backlog-graph`: order them, or move the shared code into a small task both depend on. Access rules on every endpoint (BKG-AUTH-…) are the exception: they come from one guard of the skeleton.
7. **What only a browser shows.** An AC about layout at a given width, scrolling, focus order in a real browser or anything else a unit test cannot measure gets `"verifiedBy": "qa"`: the executor covers it as far as unit tests reach (status `partial` is accepted) and QA verifies it on the running product in TESTING. Keep such AC few and concrete (`At 375 px and 1280 px there is no horizontal scroll`).
8. **QA**: every frontend and backend task is verified by the QA agent on its own, automatically, after its review (states READY_TO_TEST and IN_TEST) — do not plan a QA task per feature. Plan QA tasks only for **end-to-end journeys across tasks** (kind `User journey`, e.g. search → book → my bookings): such a task `verifies` the tasks of the journey and lists each of them in `dependsOn`; its defects are routed back to them. One more QA task is always planned when people sign in by role (the specification's roles, which the contract's `Role` carries): **`Q-nn` of kind `Role sessions`**, the set-up the design review photographs the screens behind sign-in with. It `dependsOn` the backend task of the test-support user creation (`POST /test/users`) and of signing in, and the frontend task of the sign-in screen; `verifies` is empty; its AC: `qa/sessions/roles.setup.ts` has one `setup` per role that signs in — it creates the user through test support with what the role's area needs, signs in through the sign-in screen as a user does, and saves the browser state in `.auth/<role>.json` (skill `qa-e2e-playwright` → Role sessions); `npx playwright test --project=sessions` passes against the running product. The Factory holds the design review of every other frontend task until it is done.
9. **UI brief** of a frontend screen, form or dialog (`ui`), when the product owner has agreed how that screen looks or the Factory's defaults do (`factory-defaults` → Screens: every page pattern and template of the stack is a default of the product — sign-in and registration, the home page, header and footer, and each one added later; give a screen its pattern without asking): `pattern` when a page pattern of the stack fits (`auth-split` for sign-in and registration, `home-showcase` for the home page, `account-profile` for the profile page, `resource-details` for one resource's page (a hotel's), `resource-catalog` for the list of resources (of hotels), `staff-desk` for the bookings of a location's staff (the receptionist's), `staff-admin` for the staff page, `report-builder` for the reports), the label of the one `primaryAction`, what the user sees first (`emphasis`, most important first) and each state with what it shows (`states`). It says what the screen is, not how to code it. Any other screen the owner has not agreed yet gets no brief. A text that names the product says "the product's name" (the approved brand's), never spells it.
10. **Design system, then screen designs, then the built design system, then screens.** The designer owns how the product looks and draws it whole before the frontend builds any of it. Plan, in this order:
    - one designer task `D-nn` of kind `Design system` (`gate: "screen-design"`): every component of the product as a template, from the UI briefs of all screens at once (`frontend/public/mockups/components.html`, `docs/design/components.md`, the prototype's entry `index.html`);
    - for every screen, form or dialog with a UI brief a designer task of kind `Screen design` (`gate: "screen-design"`: the owner clicks through the mockups and approves them or sends them back), its description naming its screens and files (`frontend/public/mockups/<screen>.html`, `docs/design/screens/<screen>.md`). The screen designs run **one after another**: the first waits for the design system, each next one for the previous one (a screen design adds the components it lacks to `components.html`, so two at once would both write it);
    - small frontend tasks of kind `Design system build`, **reusable building blocks first**, each porting a group of 3–6 components of the approved `components.html` — at most 3 when the group holds components built on the library (a select, a date range, a table, a dialog, a toast, a photo viewer: `data-base="p-…"` in `docs/design/components.md`), which take the most work to match their templates — (`docs/design/components.md` lists them with their bases) to shared Angular components with the same `ht-*` tags and showing them in the product's gallery (`/design-system`, `fe-design-system` → The gallery), its description naming its tags: (1) the basics — buttons, the icon, the form fields (text, password, select, dates, code cells, guests), checkboxes, badges; (2) the shell — header, footer, navigation, page, breadcrumbs; (3) composites — cards, lists, tables, the pager, filters; (4) dialogs and feedback — the dialog, toasts, the empty, loading and error states. A group that is larger is split into two tasks of its kind (the fields: text and password first, then choices and dates). A build task builds components and nothing else: shared validators, formats and rules of a form are tasks of their own kind, or part of the first screen that needs them. The first waits for the last screen design, each next one for the previous one, so nothing is built twice and a composite uses the basics it is made of;
    - every frontend task with a UI brief — a page, a form or a dialog — names the screen design that draws it **in its own `dependsOn`** (a form or a dialog drawn in its page's mockup names that page's screen design), not only through another frontend task it waits for: the screen designs run in a chain, so waiting for an earlier screen does not mean its own mockup is approved. It also waits for the last design system build task, and says it builds that design from those components.
    - every routed screen (`New routed screen`, a `Page pattern …`) has a UI brief and so a screen design — the admin and staff screens too; the `backlog-graph` gate names the one that does not.

    The theme and the layout shell build on the brand and need none. The built screens are reviewed by the designer automatically before QA — plan no review task. An AC names a colour, a font or a brand picture by its role in the brand (the brand's page background, the primary colour, the heading font), never by its value: the owner may change it when she approves the brand, and the theme carries her value.

11. **Human gates**: set `gate` only where a person must look before dependants start (`theme` for the visual baseline, `screen-design` for the mockups). Everything else is checked by gates and the review agent.
12. **Priority**: `priority` (`high`, `medium`, `low`; omit for medium) orders the ready tasks of one role; dependencies always come first. `high` for what unblocks other roles or the first user journey (schema, API plumbing, sign-in), `low` for polish.
13. **Review**: leave `review` unset; set `false` only for a trivial change where an agentic review costs more than it can find.
14. **Values by their variable, the product by no name.** An AC and a description name a value of the product by its variable's path (`domain.pages.desk` bookings a page, `domain.stay.changeWindowHours` hours before check-in, `photos.maxUploadBytes`), never by its number: the executors and QA read it from `PRODUCT_CONFIG`, and the owner may change it at a gate. `docs/product/backlog.md` starts `# Backlog` and calls it "the product"; its name lives only in `identity.name` of `product.variables.yaml`.

## Task brief (Agent lab)

A person writes what they want in their own words (the task's description); you return `backlog` with exactly **one** item that a single agent can build, so the person can try that agent on it.

- Choose the role and `kind` (plus `additionalKinds`) from the role's skill index, as in a decomposition.
- `dependsOn` is empty: the task runs on its own, on the stacks' skeleton or on an earlier accepted experiment. A frontend task works on contract mocks, so it does not wait for the backend.
- Take behaviour from the approved specification, operations from the approved contract and technical values from `factory-defaults`; carry the domain rules and use cases the request touches.
- A screen, form or dialog gets a UI brief (`ui`) — the request says how the screen should look; take the pattern it names (`auth-split` for sign-in and registration, `home-showcase` for the home page, `account-profile` for the profile page, `resource-details` for one resource's page (a hotel's), `resource-catalog` for the list of resources (of hotels), `staff-desk` for the bookings of a location's staff (the receptionist's), `staff-admin` for the staff page, `report-builder` for the reports).
- The product's name comes from the approved brand: an AC says "the product's name" (the logo's text, the copyright), never a spelled name — the Factory gives the frontend the brand's name.
- Say in the description what already exists that the task replaces or reuses, when the request says so.
- Write nothing under `docs/product/`; the item is the whole output.

## Impact analysis (architect, Contract amendment)

When a contract change needs new work, propose only the new tasks (new ids). The task that handed back waits for them automatically.
