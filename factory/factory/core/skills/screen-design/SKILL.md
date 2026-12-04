---
name: screen-design
description: Shows the Designer how to design the product before it is built - first the design system (every component as a template of the theme's classes in components.html, the prototype's entry index.html, docs/design/components.md), then each screen as a clickable mockup made only of those components and the theme's layout classes, with its description - which the owner clicks through and approves before the frontend ports the same ht-* components and screens to Angular. Use for a Design system and a Screen design task.
---

# Designing the product before it is built

Checked by: `output-contract`, `scope`, `mockup-links`, `mockup-markup`, `mockup-duplicates`.

You own how the product looks; the frontend builds what you design. The owner clicks through your mockups as through a prototype and approves them (gate `screen-design`); a send-back is a comment on your mockup: change what it says, keep the rest, report the same files. After approval nothing changes by prompt any more: the frontend builds exactly this.

The frontend **ports**, it does not redraw: each `<template data-component="ht-x">` of yours becomes the shared Angular component `ht-x` (same tag, variants as inputs, slots as content), and a screen's markup becomes the page's template almost line by line. So whatever you draw twice, the product builds twice — draw it once, as a component.

## Before you write

- The UI briefs (`pattern`, `primaryAction`, `emphasis`, `states`) and AC of the screens: what each is for.
- The page pattern of the stack (`fe-ui-patterns`) the screen follows: keep its structure.
- The approved brand in `product.variables.yaml` → `brand` (its one home): the surfaces and the colour of each role on them (`brand.surfaces`; the page's in `brand.colors`), the icon set, the photos and their slots. `docs/brand/brand.md` says why, never a value.
- `docs/design/components.md` and `frontend/public/mockups/components.html`: the components there are; use them.

## The prototype

Every page under `frontend/public/mockups/` is a static page on the product's own theme:

```html
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Усі готелі</title>
    <link rel="stylesheet" href="/styles.css" />
    <script type="module" src="/mockups/_factory/mockup-runtime.js"></script>
  </head>
  <body class="bg-background text-text">
    …
  </body>
</html>
```

The Factory's runtime (`/mockups/_factory/`, never edited) draws every `<ht-*>` element from its template in `components.html` and every `<ht-icon>`, loads the brand's fonts as the app does (the links the Factory generates from `brand.fonts`, DEF-DS-08: never a font link of your own), sets the page's `<html lang>` to the product's locale (`identity.locale`, from the same generated file: a mockup writes no `lang` of its own), and adds a floating list of the screens. The theme compiles the classes of the mockups (`@source '../public/mockups/*.html'`), so every class of the theme works: `bg-canvas`, `on-glass`, `text-text-secondary`, `gap-4`, `lg:grid-cols-3`.

**Only the theme's classes and the components** (`mockup-markup`):

- no `<style>`, no `style="…"`, no stylesheet of your own (`*.css` under `mockups/`), no colour value (`#hex`, `rgb()`, `bg-[#…]`) — a colour the brand lacks is a question for a brand change;
- no `<svg>`: an icon is `<ht-icon name="search">`, the file `frontend/public/brand/icons/search.svg` (→ Icons), sized with classes (`class="size-5"`); `label="Wi-Fi"` when the icon alone carries meaning;
- no bare control on a screen: `<button>`, `<input>`, `<select>`, `<textarea>` and every card, field, badge, pager live in `components.html`; a screen uses `<ht-button>`, `<ht-text-field>`, `<ht-hotel-card>`…
- every `<ht-*>` a screen uses is a template of `components.html`;
- colours only through the theme's semantic tokens and the surface's `on-<surface>` (`text-text`, `text-text-secondary`, `bg-canvas`, `border-border`), never a palette step (`text-neutral-700`, `bg-primary-600`): the frontend copies the classes as they are and its conventions accept only the tokens (FE-TW-03); a colour the surface lacks is a brand change;
- every text, icon, border, focus ring and filled control reads on the surface it lies on — text 4.5:1, the rest 3:1 — by a pair of the approved surfaces (`product.variables.yaml` → `brand.surfaces`); a pair the brand does not list is not used (ask for a brand change). The Factory measures every mockup before the owner sees it: a text below its norm sends the mockups back to you as a failed check (`mockup contrast`, DEF-A11Y-01), so only mockups that read reach the owner and, approved, the frontend.

### The mockup is the frontend's template

The frontend takes a mockup's markup and classes into the product as they are and only builds the Angular around them (DEF-DS-07), so write every page and template as the product, not as a picture:

- semantic elements as the page needs them: one `h1`, `h2`–`h6` in order, `nav`, `main`, `section`, `ul`/`li`, a label for every field;
- the layout classes for 375 and 1280 px on the elements themselves (`flex-col lg:flex-row`, `w-full`, `min-w-0 flex-1`); a row of fields and its button aligned by DEF-DS-01 (`items-start`, one control height);
- every state drawn as the product shows it — empty, filled, an error at its field, busy, done: a state's section is that state's template;
- what only presents the prototype — a state's heading, a note for the owner — carries `data-showcase`; the frontend leaves it out;
- every variable in a text marked (DEF-DS-06).

### Links

Every link and button that leads to another screen is a link to that screen's mockup — the logo to `/mockups/home.html`, "Register" to `/mockups/register.html`, a hotel card to `/mockups/hotel.html`; one that opens a dialog or shows another state of the same screen links to that state's section (`#dialog-book`, `#empty`; every state section has its `id`). A screen whose mockup does not exist yet gets `href="#"`. A route of the app (`/hotels`, `/login`) is never a link of a mockup (`mockup-links`). A component that is a link passes it on: `<ht-button href="/mockups/hotel.html">` — the runtime gives the template's root the element's attributes.

### Icons

Every icon lies in one folder, `frontend/public/brand/icons/<name>.svg`, and the prototype and the app both draw it from there by its name (`<ht-icon name="chart-bar">`): the frontend adds no icon of its own. Once the mockups name a new icon, export the PrimeIcons they name from the frontend folder:

```bash
node public/mockups/_factory/export-icons.mjs
```

It writes each named PrimeIcon of the stack's set the folder lacks (its root `id="icon"`) and keeps own icons; a name it does not find in the set is one you draw as an own icon of the brand (skill `brand-design` → Icons). An icon without its file shows a red frame on the mockup, and the gate `mockup-markup` returns it.

## Design system (kind `Design system`)

The first design task, before any screen: from the UI briefs of **all** screens of the product, every piece used on two screens or more, or that the product will clearly reuse — buttons, fields (text, password, dates, guests), a card of each resource, badges, a pager, the empty, loading and error states, the preloader, the default picture, a dialog, the page header — as a template:

```html
<template data-component="ht-button" data-variant="primary" data-base="p-button">
  <button type="button" data-pt="root" class="inline-flex h-11 items-center gap-2 rounded-control bg-primary px-5 font-medium text-text-inverse">
    <slot name="icon"></slot><slot>Головна дія</slot>
  </button>
</template>
<template data-component="ht-button" data-variant="secondary">…</template>
<template data-component="ht-hotel-card" data-base="native">
  <article class="flex h-full flex-col overflow-hidden rounded-card bg-canvas on-canvas">
    <slot name="photo"><img src="/brand/placeholder.svg" alt="" class="aspect-video object-cover" /></slot>
    <h3 class="font-heading text-lg"><slot name="title">Forest Lodge</slot></h3>
    <slot></slot>
    <ht-button variant="primary" class="mt-auto">Переглянути</ht-button>
  </article>
</template>
```

- **The product is built on a library of ready components** (the stack's: PrimeNG, `fe-primeng`), so a component starts from what the library has. Each template names its base in `data-base`: the library component it is (`p-button`, `p-select`, `p-datepicker`, `p-dialog`, `p-inputtext`, `p-password`, `p-checkbox`, `p-paginator`, `p-toast`, `p-skeleton` …) or `native` for semantic HTML the library has no component for (a card, a list, the header). Draw a library-based template as that component renders with the theme — its parts and states as the library gives them, the look in the theme's tokens — never a structure the library cannot take; the frontend customises it only through the preset and `pt`.
- **A library-based template names the library's own parts and states.** Before you draw one, read what the installed library gives that component — from `frontend/`, `node <Factory root>/factory/stacks/angular22-primeng-tailwind/checks/run.mjs --pt p-selectbutton` lists the parts its pass-through names (`root`, `pcToggleButton.root`, `pcToggleButton.content` …) and the attributes it sets by state (`aria-pressed`, `data-p-checked`, `data-p-disabled`). Then: (1) every element of the template that carries classes stands for one of those parts and says which in `data-pt` (`<div data-pt="root" class="inline-flex h-control …">`, `<button data-pt="pcToggleButton.root" class="…">`): the frontend gives each part exactly those classes, so an element no part stands for cannot be built — leave it out, or choose another base or `native`; (2) a state is drawn by the library's own attribute, never by one the library does not set: the chosen segment is `aria-pressed="true"` with `aria-pressed:bg-primary aria-pressed:text-text-inverse`, not `aria-checked`, so the same classes work in the prototype and in the product; (3) what the library draws by itself and the design does not want (its own frame, background, a second close button) is named in `docs/design/components.md` under the component as _not shown_, so the frontend takes it off.
- One root element per template; `data-variant` for each variant (a template without one is the default); `<slot>` for the content, `<slot name="…">` for named parts. A slot's own content is the sample the showcase shows — write a real sample in the product's language; a variable inside the template's own text (a count, a score, a name) is marked as on a screen (DEF-DS-06).
- A template may use other components (`<ht-button>` inside a card): composition, not copies.
- A template is the shared component's markup: the frontend ports its tag, semantic elements and classes (DEF-DS-07), so draw it once as the component looks in the product (one date field with one summary, not two boxes), with every state the component has.
- Every component lies on a surface the brand lists (`product.variables.yaml` → `brand.surfaces`), with that surface's roles; a component on a surface the brand does not list, or on another than the brand names for it (the header, the footer), is a brand change, not a choice here.
- Same thing, same template: equal controls have equal height, border and padding everywhere (the brand's control size).
- `components.html` holds only the templates (and the page head above); the runtime shows each one drawn, under its name, as the design system's page.
- `index.html`: the entry of the prototype — the product's name and a list of every screen's mockup (`<a href="/mockups/<screen>.html">` with the screen's name), `components.html` as the design system. A Screen design adds its screens there.
- `docs/design/components.md`: per component its tag, its base (`p-select` or `native`), purpose, variants, slots, the attributes it passes on, its states, and the screens that use it — the frontend's list of shared components to build. No colour value and no contrast table: colours are roles and tokens, their values live in `product.variables.yaml` → `brand`, and the Factory measures every mockup's contrast itself. An AC that asks for readable text is met by the mockups on the approved surfaces, not by a table.

Report `screenDesign` with `file: "docs/design/components.md"`, `screens: ["components"]` and the mockups `components` and `index`. Report the artifact `{ "type": "design", "path": "docs/design/components.md" }`: the frontend, its reviewer and QA read the approved design from it. A Screen design that changes `components.html` or `components.md` reports the same artifact again.

## Screen design (kind `Screen design`)

`frontend/public/mockups/<screen>.html`: the screen made of the design system's components and the theme's layout classes, with sample data in the product's language and the brand's photos (`/brand/…`). Every state the design names on one page, one under the other, each a `<section id="…">` with a heading (content, loading, empty, error, an open dialog), so the owner sees them all — the same components in every state, never a copy of the markup.

Every place of a variable in a text is marked `<data value="<field>">sample</data>` (`<data value="email">olena@mail.com</data>`, DEF-DS-06); a slot that holds the value alone is the mark itself (`<data slot="title" value="hotelName">Forest Lodge</data>`). The frontend replaces it with the real variable. An unmarked sample reads as fixed text.

The product's name is such a variable, `productName`, with `identity.name` as its sample. An attribute that holds a variable is marked too: the logo is `<img src="/brand/logo.svg" alt="" data-alt="productName" class="h-8 w-auto" />`, and the runtime fills its `alt` from the page's (or a template's) `<data value="productName">`. Never spell the name anywhere else — not in an `alt`, an `aria-label` or the page's `<title>`: a rename would leave it behind.

A piece the design system lacks is **added to `components.html`** as a new template (and to `components.md`), not drawn on the screen: the screen designs run one after another, so the next one already has it. A block that repeats on two screens is a component (`mockup-duplicates`).

### The description

`docs/design/screens/<screen>.md`, one per screen, in this order:

1. **Purpose** — one line: who uses it, for what, the main action.
2. **Layout** — the blocks from top to bottom at 375 px and at 1280 px (columns, what moves where), with spacing in the theme's steps.
3. **Surfaces** — the surface of each block (page, card, glass-on-photo, scrim, dialog) and so its `on-<surface>`, as the brand names it (`product.variables.yaml` → `brand.surfaces`); never a colour of its own.
4. **Main action** — its label, place and component variant; every other action is secondary.
5. **What is shown** — each piece of information once, in the order of `emphasis`; what is left out on purpose; every text with a variable and the variable it names (DEF-DS-06; `#code-resent`: the alert names the e-mail the code went to).
6. **States** — loading, empty, error and any state of the AC, with the components that show them.
7. **Components** — the `ht-*` components it is made of; the ones this task added to the design system.
8. **Links** — each link's mockup and the route of the app it stands for: the frontend links routes, not mockups.
9. **Text** — the visible labels in the product's language.

A detail a brand surface cannot give (a colour, a new surface) is not invented here: it goes into `questions` as a brand change.

The Factory photographs each mockup in the brand's themes at 375 and 1280 px and measures its contrast; the owner sees the screens on the approval card and opens the prototype from there.

## Result

```json
{
  "screenDesign": {
    "file": "docs/design/screens/hotels.md",
    "screens": ["hotels"],
    "mockups": [{ "name": "hotels", "path": "/mockups/hotels.html" }]
  },
  "changedFiles": [
    { "path": "docs/design/screens/hotels.md", "change": "added" },
    { "path": "frontend/public/mockups/hotels.html", "change": "added" },
    { "path": "frontend/public/mockups/components.html", "change": "modified" },
    { "path": "frontend/public/mockups/index.html", "change": "modified" }
  ]
}
```

## Checklist

- The page head links `/styles.css` and the runtime; the body uses only the theme's classes.
- No style, stylesheet, colour value, `<svg>` or bare control on a screen; icons are `<ht-icon name>`, each a file of `frontend/public/brand/icons/` (exported or drawn).
- Every `<ht-*>` of a screen is a template of `components.html`; a new piece became a template there.
- Nothing drawn twice: a repeated block is a component; equal controls look equal.
- A library-based template (`data-base="p-…"`): every element with classes names its part of the library (`data-pt`, from `run.mjs --pt <base>`), every state is drawn by an attribute the library sets, and what the library draws and the design does not show is listed in `components.md` (gate `mockup-markup`).
- Every link leads to a mockup, a state on the page or `#`; the description names the route it stands for.
- Every block has a surface from the brand; one main action, filled on its surface.
- Loading, empty and error are designed with the shared components.
- Colours are semantic tokens and `on-<surface>`, never a palette step; every pair is one of the approved surfaces (`brand.surfaces`) at its norm (text 4.5:1, the rest 3:1).
- Written as the product (DEF-DS-07): semantic elements, layout classes for 375 and 1280 px, rows aligned by DEF-DS-01, every state, variables marked, presentation-only parts `data-showcase`.
- `index.html` lists every screen; `components.md` lists every component, with no colour value.
- The product's name is never spelled: `<data value="productName">` in a text, `alt="" data-alt="productName"` on the logo, and `data-aria-label` or `data-title` the same way when an attribute names it.
