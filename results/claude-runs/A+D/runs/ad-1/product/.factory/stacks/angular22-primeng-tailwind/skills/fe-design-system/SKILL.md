---
name: fe-design-system
description: Ports the approved design system - every template of frontend/public/mockups/components.html - to shared Angular components with the same tags (ht-button, ht-hotel-card), variants as enum inputs and slots as content projection, so every screen is composed from them as its mockup is. Use for the Design system build task and whenever a screen needs a component of the design system.
---

# Building the design system

Rules: DEF-DS-07, FE-UI-05, FE-UI-06, FE-SPLIT-02, FE-COMP-03, FE-STRUCT-02, FE-TW-03.

The designer drew the product once: `frontend/public/mockups/components.html` holds every component as a `<template data-component="ht-…">` on the theme's classes, `docs/design/components.md` lists them (purpose, variants, slots, attributes, states, screens), and each screen's mockup is made only of those tags. The owner clicked through it and approved it. You **port** it; you do not redesign it.

## Reading a mockup

A mockup (`frontend/public/mockups/<screen>.html`) is a static page on the product's theme, written as the product's own markup:

- every `<ht-*>` element is drawn from its `<template data-component>` in `components.html`; a screen holds no bare control and no `<svg>`;
- each state of a screen (empty, filled, an error, busy, a dialog) is a section with its `id`; that section is the state's template;
- an element with `data-showcase` only presents the prototype (a state's heading, a note for the owner): leave it out;
- `<data value="email">olena@mail.com</data>` marks a variable: build it from the real value, never the sample (DEF-DS-06);
- a link to another mockup (`/mockups/hotel.html`) is that screen's route (`AppRoute`), a link to a state (`#dialog-book`) the action that shows it;
- `<ht-icon name="search">` is the file `public/brand/icons/search.svg`; the frontend adds no icon of its own.

## One component per template

For each `data-component` (all its `data-variant`s together):

| In the template                                                   | In Angular (`shared/ui/<name>/`)                                                                                                         |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `data-component="ht-hotel-card"`                                  | selector `ht-hotel-card`, class `HotelCard`, folder `shared/ui/hotel-card/` (`tpl-presentational-component --variant shared`)            |
| `data-base="p-select"`                                            | the component wraps that PrimeNG component (`fe-primeng`); the template's classes reach it through the preset or `pt`                    |
| `data-base="native"`                                              | the component's template is the template's markup: the same semantic elements and classes                                                |
| `data-variant="primary"`, `"secondary"`                           | `variant = input<ButtonVariant>(ButtonVariant.Primary)` with an enum of the variants; the classes per variant in a `.constants.ts` map   |
| `<slot></slot>`                                                   | `<ng-content />`                                                                                                                         |
| `<slot name="icon">`                                              | `<ng-content select="[slot=icon]" />` (the screen writes `<ht-icon slot="icon" …>`)                                                      |
| a slot's own sample content                                       | nothing: samples belong to the mockup, never to the component                                                                            |
| an attribute the runtime passes on (`href`, `disabled`, `aria-*`) | an input (`href` → a `routerLink` input of `AppRoute`, `disabled` → `input<boolean>`)                                                    |
| `<ht-icon name="search">`                                         | the file `public/brand/icons/search.svg`, drawn by the icon component by its name (below)                                                |
| the template's tag, semantic elements and classes                 | carried over (DEF-DS-07): the same headings, lists, buttons, labels and roles with their classes; Angular adds bindings and control flow |

- **Build each component by hand from its template**, one after another, with its test: a script that turns the templates into components gives empty shells that look like the system and are not it. The review returns it.
- A library-based template is drawn as the library renders it; its inner DOM is the library's. Each element of such a template names the part of the library it stands for in `data-pt` (`data-pt="pcToggleButton.root"`): give that part exactly that element's classes through `pt` (or the preset), in a `.constants.ts` map keyed by the part, and keep the state classes as written (`aria-pressed:bg-primary` works because the library sets `aria-pressed`). The parts and state attributes of a component come from one command, not from reading `node_modules`: from `frontend/`, `node <Factory root>/factory/stacks/angular22-primeng-tailwind/checks/run.mjs --pt p-select`. An element without `data-pt`, a part the library does not have, or a state the library does not set is a question to the designer, never a hand-written copy of the component. What `docs/design/components.md` lists for the component as _not shown_ (the library's own frame, background, a second close button) is taken off through `pt` or the component's inputs.
- The icon component (`ht-icon`) draws every icon from the brand's folder by its name, never icon by icon — no case per icon, no `@primeicons/angular` import: the designer exports every icon the mockups name into `public/brand/icons/` (gate `design-system`, FE-UI-07):

  ```html
  <svg class="size-full" aria-hidden="true"><use [attr.href]="'/brand/icons/' + name() + '.svg#icon'" /></svg>
  ```

  An icon without its file is a handback to the designer, never a file the frontend draws.

- A form field of the design system (text, password, dates, guests) is a form control: build it with `tpl-shared-form-control` (`FormValueControl`), its look from the template.
- A component the stack already scaffolds (`tpl-search-panel`, `tpl-date-range-field`, `tpl-photo-gallery`, `tpl-page-preloader`, …) is scaffolded with its template and then given the design's markup and classes: the scaffold brings behaviour and tests, the design its look. Nothing of the scaffold's own layout stays — every element and class of the scaffold's template that the design's template does not have is removed, and what the behaviour needs besides (an overlap, a fade) goes on a wrapper the design allows. Keep the design system's tag as the selector.
- A component made of others (a card with an `ht-button`) uses those shared components, never a copy of their markup.
- Every component gets a DOM test of its variants and slots (`fe-testing-components`).

## Checklist

Before you finish a component or a screen, compare it with its template or mockup point by point; the frontend reviewer checks the same ones (FE-UI-05, DEF-DS-07), and they are what it returns most.

- [ ] Every component the task names is built, with its test and its gallery section. One you cannot build as drawn (no template, a base the library cannot draw) is a handback to the designer, never left out and never reported covered.
- [ ] The template's root element and its classes are the component's own root in the DOM: the host is `display: contents` (class `contents`), or the root's classes sit on the host and no second box is drawn. A host that is its own box breaks `sticky`, `w-full` and `flex-1` given from outside, and lets a click through to it.
- [ ] No class and no element of the template is added, dropped or changed, per variant: two variants never share one merged class list, and a class the template lacks (`empty:hidden`, a focus ring the theme already gives) is not added.
- [ ] A library-based component (`data-base="p-…"`) is that PrimeNG component, never a hand-written one; each state the template draws — chosen, disabled, focused, with an error, a day between two dates — is drawn through `pt` or the preset by the library's own state (`data-p-checked`, `aria-pressed`, `context.active`), and the library's own background, border, sizes and second close button do not show under the template's.
- [ ] The slots, the passed attributes (`aria-*`, `disabled`, `class`) and the semantic elements (`nav`, `li`, `caption`) with their accessible names are the template's.
- [ ] The gallery shows every variant and every state `docs/design/components.md` lists for the component (empty, filled, error, disabled, open), in a cell wide enough for its layout, and the spec counts them.
- [ ] A screen uses the shared `ht-*` components of the mockup's tags, in the mockup's order and wrappers; a place the mockup marks `<data value>` is the real variable; a text and an icon are the mockup's.
- [ ] What the mockup shows as a state of behaviour — a button busy after success, an error at its field, an action shown only when it applies — works that way, and its rule is the behaviour's own (DEF-FLD-09, DEF-FLD-10, FE-ERR-02), not only the look.

## The gallery

Every design system build adds its group to the product's gallery: the page `feature/design-system/design-system-page` at the route `design-system` (`AppRoute.DesignSystem`), in no menu. Per component one `<section>` with its tag as the heading, then every variant and every state the template draws, with the template's sample content; the shell's pieces (`ht-header`, `ht-footer`) are on every page already. Report it in `screens` as `{ "name": "design-system", "path": "/design-system" }`: the design review photographs it beside the designer's `components.html` and compares them component by component.

A build task names its group of components (`ht-…`) in its description; the gate `design-system` checks that each of them has a component with its tag and, when the template names a PrimeNG base, that the component uses it.

The result lists the components built, one line each: `ht-hotel-card → shared/ui/hotel-card (variants: —, slots: photo, title, default)`. A template you cannot port as drawn (a state with no data to drive it, a variant nothing uses) is a note, not a silent change.

## Screens

A screen is built from its mockup by `fe-ui-patterns` → The mockup is the template; a component of `components.html` a screen needs and the code lacks is built there by the table above.
