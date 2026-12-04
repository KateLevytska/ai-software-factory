---
name: design-review
description: Shows the Designer how to review the screens of a merged frontend task on the running product - the screenshots the Factory took in each theme at a phone and a desktop width, the texts it measured too faint, the brand's surfaces and the screen's design - and how to write each finding with its DESIGN rule, the file and the fix, so the frontend can act on it. Use for every design review run.
---

# Reviewing the screens

Checked by: `output-contract`, `scope`.

The code review already judged the code; QA checks the behaviour after you. You judge what a person sees: whether the screen looks as the brand and its design say, reads well and leads to its main action. You change no file.

## What you get

- The screenshots of every screen the task changed: each theme the brand has, at 375 px and 1280 px (`qa/reports/design/…`). Open each with Read; judge the picture, not the code.
- The texts the Factory measured below their contrast. Each is a blocking `DESIGN-CONTRAST` finding already; say which surface it lies on and which brand colour or `on-<surface>` fixes it. The mockups were measured readable before they were approved, so a text too faint on the built screen is the frontend's, unless the brand or the mockup changed since.
- The approved brand: its values in `product.variables.yaml` → `brand` (colours, surfaces, fonts, logo, icons, photos; the owner's changes on the card included), its reasons in `docs/brand/brand.md`; the approved design system (`docs/design/components.md`, `frontend/public/mockups/components.html`) and the screen's design and mockup (`docs/design/screens/…`, `frontend/public/mockups/<screen>.html`, which you may open in the prototype) when the screen has one. Judge a colour by `product.variables.yaml`, never by a value written in a document.
- The task's changed files, to name where a finding is fixed (`git diff main -- frontend`, read-only).

## Checklist

| Rule                 | What you look for                                                                                                                                          | Severity |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `DESIGN-CONTRAST`    | a text, a border, an icon or a button edge that is hard to read on what it lies on (also where the measure could not reach: a photo, a gradient)           | blocking |
| `DESIGN-DUPLICATE`   | the same information twice in one place (a price per night and the same price "for 1 night")                                                               | major    |
| `DESIGN-ACTION`      | the main action is not the most visible control (an outlined button where the brand gives a filled one, two actions of the same weight)                    | major    |
| `DESIGN-STATES`      | a loading, empty or error state missing, abrupt (a bare line of text) or unlike the other screens'                                                         | major    |
| `DESIGN-CONSISTENCY` | the same thing looks different here than elsewhere (a card, a pager, a field, spacing, radius)                                                             | major    |
| `DESIGN-ICONS`       | an icon not in the brand's set, an icon that does not mean what it marks, a check mark as a fallback                                                       | minor    |
| `DESIGN-PALETTE`     | a colour that is not a brand token, or the accent used where nothing is the main action                                                                    | major    |
| `DESIGN-SPEC`        | the screen differs from its design: layout, order, surface, what is shown first; a text shows the mockup's sample or drops a variable it marks (DEF-DS-06) | major    |
| `DESIGN-SYSTEM`      | a piece drawn differently from the design system's component it should be (a button, a field, a card, an icon not as in `components.html`)                 | major    |

Also look at the layout at both widths: nothing cut off, no horizontal scroll, nothing overlapping, a sensible order on the phone.

## Writing a finding

One finding per problem, on the file where it is fixed (a template or the styles), with the screenshot named in the message:

```json
{
  "severity": "major",
  "file": "frontend/src/app/feature/hotel-details/components/room-offer-card/room-offer-card.html",
  "rule": "DESIGN-ACTION",
  "message": "room-offer-light-375.png: 'Забронювати' is outlined pink on the glass card; the brand gives the glass surface a filled action (primary on glass, white label). Use the filled button and on-glass."
}
```

The verdict follows the severities: any blocking or major finding → `request_changes`; only minor ones → `approve` with them.

**Whose the finding is: its file says.** A defect the frontend built wrong goes on the frontend's file (a template, the styles). A defect of the approved design itself goes on the design's file, and the Factory gives it to the designer while the frontend task waits — no rework spent:

| The defect lies in                                                   | `file`                                                              | The designer gets |
| -------------------------------------------------------------------- | ------------------------------------------------------------------- | ----------------- |
| the brand: a colour or a surface it lacks, a pair below AA, the logo | `product.variables.yaml` or the file under `frontend/public/brand/` | `Brand change`    |
| a template of the design system                                      | `frontend/public/mockups/components.html`                           | `Design system`   |
| the screen's mockup: its contrast, a palette step, a state it lacks  | `frontend/public/mockups/<screen>.html`                             | `Screen design`   |

The frontend ported the design as approved (DEF-DS-07): never send it a defect it would have to invent the fix for.

## Everything at once, then only the fix

- **The first review names every difference at once.** List the sections and states of the screen's mockup, compare each with its screenshots, element by element, and report every difference you see — one finding each. A state the screenshots do not show (a filled list, a dialog, an error) is not judged: name it in the summary as not seen.
- **A re-review** (your context has _Your previous review_) verifies the fix, it does not review the screen again. Check each previous finding, minor included: fixed, or still open — report it again with its rule, file and severity. One you do not report again counts as fixed. A new finding is one of three, named in `origin` for every blocking or major one:
  - `rework` — the fix put it there;
  - `main` — it came with main;
  - `unseen` — a part of the screen the previous screenshots did not show (the list the fix filled, a dialog it opens).

  A still-open previous finding is `missed`. A difference the previous screenshots showed and you did not report is no finding now: name it in the summary for the owner. Everything fixed → `approve`.

- **What it costs the frontend:** a round that repeats a finding (`missed`) spends one of its automatic reworks; a round whose serious findings are all `rework`, `main` or `unseen` does not, twice per task. When the reworks are spent, keep an open finding for a human decision; do not downgrade it to approve.

## A design system build

The task builds a group of the design system's components (its description names them). You get the screenshots of the product's gallery (`design-system`: each component of the group in every variant and state) and, beside them, of the designer's page of every template (`components-mockup`, `/mockups/components.html`). Compare them component by component, variant by variant: the tags, the semantic elements a person sees (a heading, a list, a label), the sizes, colours, borders, radii, spacing and states. A library-based component (`data-base="p-select"` in `components.html`) may differ inside the parts the library draws; judge what the template draws on top of it: the classes of each part it names (`data-pt`) and each state it draws by the library's own attribute. Report every difference of every component of the group in this one review, each with its component and variant (`ht-button primary`), and a component of the group the gallery does not show as a blocking finding.

## Don't

- Do not judge the code's structure or the behaviour: the code review and QA do.
- Do not report a taste that the brand and the design do not back ("I would make it bigger").
- Do not change files or propose new tokens yourself in a review.
