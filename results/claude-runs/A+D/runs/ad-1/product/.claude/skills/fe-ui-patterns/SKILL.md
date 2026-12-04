---
name: fe-ui-patterns
requires:
  - fe-design-system # how a component of the design system the screen needs is built in shared/ui
description: Lays out a screen by the analyst's UI brief (Task.ui) and the stack's page patterns - one primary action, what is seen first, every state - the full-screen auth-split pattern of the sign-in and registration pages, the home-showcase pattern of the home page and the account-profile pattern of the profile page and the resource-details pattern of a hotel's page and the resource-catalog pattern of the hotels list, and the staff-desk, staff-admin and report-builder patterns of staff and admins. Use for every task with a UI brief and for the layout shell.
---

# Page patterns

Rules: FE-UI-01, FE-UI-02, FE-UI-03, FE-UI-04, FE-UI-05, FE-UI-06.

The analyst says what a screen is, the designer how it looks (the screen's design and its approved mockup, which are in your context); this skill says how it is built: the templates, components, routes and states of each pattern. Read the task's **Screen (UI brief)** and the screen's design before the AC. Compare what you built with the design and `screen-patterns` before you finish: a look the design does not give is a question, not your choice. A mockup's links lead to other mockups (`/mockups/<screen>.html`, a clickable prototype): the screen you build links the app's routes from `AppRoute` instead, as its design names them. The mockup is made of the approved design system's components (`<ht-button>`, `<ht-hotel-card>`, `<ht-icon>`), which the Design system build ported to shared components with the same tags: the page's template is the mockup's markup with the data bound — the same tags, layout classes and order. Never a bare `<button>`, `<input>` or inline `<svg>` where the design system has a component, never a local copy of one (FE-UI-05, FE-UI-06); a piece it lacks is a question to the designer.

## The UI brief

| Field           | What you do with it                                                                                   |
| --------------- | ----------------------------------------------------------------------------------------------------- |
| `pattern`       | Build the screen by that pattern below (FE-UI-01); no pattern means the layout of the brief decides   |
| `primaryAction` | The only `p-button` without `severity`/`outlined`/`text` on the screen; every other action is lighter |
| `emphasis`      | Largest type and first position, in the order given; the rest is secondary text                       |
| `states`        | One template branch per state (`@if` / `@switch` on a computed state, not nested `@if`)               |
| `layout`        | Placement the pattern leaves open                                                                     |

A screen whose AC needs something the pattern does not allow keeps the AC and names the deviation in the result's `notes`.

## The mockup is the template

A screen task gets its mockup (`frontend/public/mockups/<screen>.html`) and its design (`docs/design/screens/<screen>.md`). The screen's template carries over the mockup (DEF-DS-07): the same `ht-*` tags, semantic elements, layout classes and order; each state's section of the mockup is that state's template (empty, error, done…). Each link is the route of the app the design names. You port the screen; you never redraw it.

You build only the Angular around the markup, by your skills: the split into components, inputs and outputs, bindings, `@if`/`@switch` between the states, forms and logic. You add, drop or change no tag, semantic element or class; the parts marked `data-showcase` (a state's heading in the prototype) stay out. What you cannot build from the markup — a class a behaviour needs, a state the mockup lacks — is an open question to the designer, never markup of your own.

Before you write the template, list every `ht-*` tag of the mockup and find its component:

| The tag of the mockup                                                               | What you do                                                                                                                                |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| has a component (`shared/ui/<name>/`, or `core/layout/` for the shell)              | use it: bind its inputs, project its slots                                                                                                 |
| has a `<template data-component>` in `components.html` but no component yet         | build it in this task in `shared/ui/<name>/` by `fe-design-system` (one component per template, with its DOM test); name it in the `notes` |
| needs what its component lacks (a placeholder, a state, a variant the mockup draws) | add that input or variant to the shared component, never a local copy in the screen                                                        |
| has a component that renders unlike its template (two boxes where it draws one)     | rebuild the shared component from its template's markup and classes (`fe-design-system`), keeping its inputs and outputs                   |
| has no template in `components.html`                                                | an open question to the designer; do not invent its look                                                                                   |

A bare `<button>`, `<input>` or inline `<svg>` where the design system has a component, or a local copy of a component, is a defect (FE-UI-05, FE-UI-06). Before you finish, compare each state of the screen with the same state of the mockup.

Each `<data value="<field>">` of the mockup's text is a place of a variable (DEF-DS-06): the text constant takes that field's real value (`Новий код надіслано на ${email}. …`); copying the sample or dropping the place is a defect (FE-UI-05).

## Layouts of the shell

The root component renders only `<router-outlet />` and the toast. The shell layout (`core/layout/shell-layout`, template `tpl-app-shell`: header, the page, footer) is the parent route of the product's screens; full-screen patterns are routes beside it (FE-UI-04).

- **Header:** fixed at the top (`h-18`), the page starts under it (`pt-18`); translucent and blurred once the page is scrolled. The logo links home; the menu's active item takes the accent colour and an underline (`routerLinkActive`, `aria-current="page"`); on the right sign-in (outlined) for a guest or the user menu once signed in, and the bell only for a role that gets notifications (DEF-UI-03).
- **User menu:** opens on hover with a mouse and on a click or a tap (keyboards, touch screens); a click while the hover has opened it keeps it open; it closes when the pointer and the focus leave it, on a click outside and on Escape (DEF-UI-03).
- **Phones and tablets:** up to `ui.menu.drawerMaxPx` px the menu items hide behind the menu button (`bars`). Up to `ui.menu.fullScreenMaxPx` px it opens a full-screen drawer; above that, up to `ui.menu.drawerMaxPx` px, a panel `ui.menu.drawerWidthPercent` % wide slides in from the right over a dimming overlay (DEF-UI-03, `tpl-app-shell` → MobileMenu). Either holds the logo, the signed-in user, the menu and, at the bottom, sign-in or My profile and Sign out; the overlay, the close button and Escape close it.
- **Footer:** the logo and the copyright; on phones one under the other.
- **The product's name** is `BRAND_CONFIG.productName` (`core/config/brand.config.ts`), which reads `PRODUCT_CONFIG.identity.name` — the name's one home — never typed in a template, a text constant or a config.

```ts
export const routes: Routes = [
  { path: AppRoute.Login, loadComponent: () => import('./feature/sign-in/sign-in-page').then(module => module.SignInPage) },
  {
    path: '',
    loadComponent: () => import('./core/layout/shell-layout/shell-layout').then(module => module.ShellLayout),
    children: [/* the product's screens */],
  },
];
```

## Pattern `auth-split`

Sign-in and registration: every page of the pattern uses one shared `acme-auth-layout` (template `tpl-auth-layout`), so they look the same.

- **Photo:** the brand photo of slot `auth-background` (`PRODUCT_CONFIG.brand.photos`) covers the screen; its `focus` side stays visible (`CoverPhoto`'s `focus`: `PhotoFocus.Right` for `focus: right`). No shell header, no theme switch.
- **Overlay:** two layers between photo and content keep text readable (FE-UI-03): the whole photo dimmed with `bg-scrim/70`, `md:bg-scrim/40`, and a gradient from the `contentSide` (`bg-linear-to-r from-scrim/80 via-scrim/50 to-transparent` for content on the left). Never a darkened copy of the file.
- **Logo:** top left, links home, its alt text names the product.
- **Column:** on the `contentSide`, at most `max-w-xl`, `px-6` on phones, `md:px-16`, `lg:px-24`; it starts below the logo, it is not centred vertically.
- **Heading:** a small uppercase eyebrow (`text-body`, wide tracking) above the page's `h1` (`font-heading`, `text-title`, `md:text-display`).
- **Form:** each field's label as `brand.fieldLabels` says (DEF-DS-04: over the field when `visible`; when `hidden`, the placeholder names the field and the label stays for screen readers), a hint below a field when the brief or an AC gives one, field errors under the field, the primary action full width (`styleClass="w-full"`), then one line with the link to the other page of the pattern (sign-in ↔ registration).
- **Registration fields** (DEF-ACC-06, DEF-ACC-04): first and last name side by side from `md` (`grid gap-4 md:grid-cols-2`), one under the other on a phone; then e-mail, password (requirements and strength) and its confirmation (`showMatch`). Sign-in: e-mail and password only.
- **Text colour:** the layout's root is `bg-scrim on-scrim`: everything on the photo inherits the scrim's text colour (`text-text`, `text-text-secondary` read the scrim's own); form children set no text colour of their own, links in the column are underlined and inherit it. `text-inverse` is only the label on a filled action. Inputs keep the preset's colours.
- **Widths:** at 375 px the column is the full width and the photo is a dim background; at 1280 px the photo's focus is visible beside the column. Neither scrolls horizontally.

```html
<acme-auth-layout [eyebrow]="text.eyebrow" [heading]="text.title">
  <acme-sign-in-form [pending]="pending()" (submitted)="signIn($event)" />
  <p>
    {{ text.registerPrompt }}
    <a [routerLink]="registerLink" class="underline">{{ text.registerLink }}</a>
  </p>
</acme-auth-layout>
```

## Pattern `home-showcase`

The home page: a banner (template `tpl-hero-banner`), then sections of photo cards (template `tpl-showcase-grid`). It is a screen of the shell layout: the shell's header and footer frame it (FE-UI-04).

- **Banner:** the brand photo of slot `hero-background`; heading, lead and two actions on its `contentSide`, entering one after another (`tpl-hero-banner` → How it enters). The primary action is a filled link button; the secondary one is outlined, and the banner's `on-scrim` draws it in the inverse colour: `<a pButton [routerLink]="…" [outlined]="true">{{ text.allHotels }}</a>` (FE-PRIME-07: a button's look is its variant) (PrimeNG 22: `pButton` takes its label as content, it has no `label` input).
- **Section:** `h2` with the accent word in `text-primary`, the link to the full list on the right; the cards in the mosaic; every state of `ui.states` is one `LoadStatus` (`tpl-showcase-grid`).
- **Card:** the whole card is one link to the item's page; its photo is decorative (`alt=""`); the heading names the item. Facts are short: a badge in the corner, chips and one status under the heading.
- **Widths:** at 375 px the banner text and the cards take the full width; at 1280 px the mosaic shows two rows of two. Neither scrolls horizontally.

A hotel card (domain `booking`): stars in the badge, the location as a chip, the free rooms as the status.

```html
@for (hotel of hotels(); track hotel.id) {
  <acme-photo-card [heading]="hotel.name" [photo]="hotel.photoUrl" [link]="hotel.link" [span]="hotel.span">
    <span cardBadge class="inline-flex items-center gap-1 rounded-badge bg-scrim/60 px-3 py-1 text-body-sm">
      <span class="sr-only">{{ hotel.starsLabel }}</span>
      @for (star of hotel.stars; track $index) {
        <acme-icon name="star-fill" />
      }
    </span>
    <span class="inline-flex w-fit items-center gap-1 rounded-badge border border-text/20 bg-scrim/30 px-2 py-0.5 text-body-sm">
      <acme-icon name="map-marker" />
      {{ hotel.location }}
    </span>
    <span class="w-fit rounded-badge px-2 py-0.5 text-body-sm font-medium" [class]="hotel.statusClass">{{ hotel.statusText }}</span>
  </acme-photo-card>
}
```

- The view model is mapped once from the API model (`fe-api-models`), in a `computed`: `span` is `chooseMosaicSpan(index)` of the hotel's place (a template calls no method, FE-PERF-01); `stars` is an array of the hotel's star count, `starsLabel` says it in words ("4 зірки"), `statusText` says the free rooms in words ("Вільних номерів: 5" or "Немає вільних номерів").
- `statusClass` comes from the `Tone` of the status: free rooms `bg-success-soft text-success`, none `bg-text/15 text-text` (the card is `on-scrim`); the words always say the same as the colour.

## Pattern `account-profile`

The profile page of every signed-in user (DEF-UI-05): `tpl-account-profile`, and for a customer the bookings with `tpl-tabbed-media-list`. A screen of the shell layout.

- **Photo and overlay:** `PhotoBackdrop` with `BRAND_CONFIG.profilePhotoSrc` and the overlay of the sign-in pages; the heading, the lead and "My bookings" are light text on it.
- **Card:** `ProfileCard`, 70 % opaque (`bg-canvas/70`); the photo and the fields are opaque. The form: first and last name side by side from `md`, then e-mail and phone; "Change" in the password row (a link-styled button opening a dialog) and "Save" — the primary action, enabled only while every field is valid (DEF-FLD-10).
- **Bookings (customers only):** `SegmentTabs` (upcoming, past, cancelled) and a `MediaCard` per booking (skill `booking-status-display`); changing a booking opens the cascading dialog (`tpl-cascade-form`, BKG-LC-002); a completed booking without a review offers "Review", which opens `ReviewDialog` (`tpl-review-dialog`, BKG-REV-001), and once sent says "Review left" with a check in its place.
- **Phones:** one column; the photo and its "Change" centred above the name, e-mail and badge; the tabs a pill switch; a booking's photo on top, its state and price in one row, Details full width.

## Pattern `resource-details`

The page of one hotel for every visitor (DEF-UI-06): `tpl-detail-overview`, `tpl-photo-gallery`, `tpl-filter-bar`, and a `p-dialog` for a room's details. A screen of the shell layout.

- **Photo and overlay:** `PhotoBackdrop` with `BRAND_CONFIG.resourcePhotoSrc`; the header, the section headings and the count of results are light text on it.
- **Header:** `DetailHeader` — crumbs Hotels (the list, `/hotels` with the same stay) / the hotel, the name as the page's `h1` with its stars in words for screen readers, the city and country.
- **Gallery:** `PhotoGallery` with the hotel's photos; "Photos · N" opens them full screen.
- **About and score:** a card with the description and a `FeatureTile` per amenity (two columns on phones, four from `md`); beside it from `lg` the `ScoreCard` — the mean of the reviews' stars (`fields.ratingMin`–`fields.ratingMax`) with its words, only when there is one — with "View on map" (Google Maps, a new tab). On phones the score card follows the About card.
- **Search:** `FilterBar` — the stay's `DateRangeField`, then guests, rooms and category each in a `SearchField` (the fields of the hotels list), and "Find"; one row from `lg`, two columns from `md`, one on phones. The values live in the URL query; the list's "View" brings its stay and guests, so the rooms are searched at once.
- **Rooms:** "Found N rooms" and a `MediaCard` per room, `openable`: the whole card and its Book open the room's dialog. Loading, empty ("No free rooms for these dates") and failed states as for any list.
- **Room dialog:** `p-dialog` (`[modal]="true"`, full width on phones): the room's `PhotoGallery`, name and category, facts, features in words, the price per night and for the stay, and Book — a visitor gets the dialog "Sign-in required" (reference-frontend table-card) with Sign in and Register (both with `returnUrl` to this page and stay) and Home; a customer books (BKG-RES-001, BKG-LC-001) and sees a toast with a link to My bookings; a room taken meanwhile → the message in the dialog and the offers reload.

## Pattern `resource-catalog`

The list of every hotel for every visitor (DEF-UI-07, reference-frontend `book-table-page`, `tables-list`, `dishes-list`): `tpl-search-panel`, `tpl-date-range-field`, `tpl-listing-grid`. A screen of the shell layout: the task adds Hotels (`/hotels`) to the shell's `NAV_ITEMS` after Home, and it is active here and on a hotel's page.

- **Photo and overlay:** `PhotoBackdrop` with `BRAND_CONFIG.resourcePhotoSrc`; `PageIntro` — the lead above the heading from `md`, below it on phones.
- **Search:** `SearchPanel` — destination (`p-select` with a filter, cities then hotels from the API), the stay's `DateRangeField`, guests (a stepper from `PRODUCT_CONFIG.domain.stay.guestsMin` to `guestsMax`) and "Find", enabled only while the search is valid (DEF-FLD-10, `fe-forms-signal`) and busy and disabled while a search runs. One row on the photo from `lg`; a white card, one field per row, on phones; the calendar opens over the page from `lg` and in the card on phones.
- **Before a search:** every hotel, most popular first (reference-frontend: "the most popular" before a search); a hotel with a chosen stay shows the lowest price of its rooms free for it, without one the lowest of all its rooms.
- **Toolbar:** `ResultsToolbar` — "Found N hotels" (the plural in words), the sort `p-select` (popularity, price up, price down), the filters: price per night (range; its popover stays open while the range is wrong — it closes only through a valid range or Clear), amenities (toggle chips, reference-frontend's dish types) behind chips from `lg` — no stars filter —, a Filters button opening a bottom `p-drawer` on phones; "Reset" is shown only while a filter is chosen (`activeCount() > 0`, everywhere it appears) and, on an empty result, clears every condition of the search — the place, the dates, the guests, the price, the amenities (DEF-UI-07).
- **Cards:** `ListingCard` per hotel — one column, two from `lg`; stars in words, the city, the score (the reviews' mean, one decimal, a star) only when there is one, two amenities in words, "from X / night" and View; the card and View open `/hotels/:id` with the stay and guests. The heart (favourites) is not built.
- **Pages:** `PagePager` under the grid, `PRODUCT_CONFIG.domain.pages.hotels` hotels a page; search, filters, sort and page live in the URL; a new search or filter goes back to the first page.
- **States:** loading (skeleton cards), empty (reference-frontend: an illustration and what to change — dates, guests, filters), failed (retry).

## Pattern `staff-desk`

The bookings of a staff member's location (DEF-UI-08, reference-frontend `reservations-page` of a waiter): `tpl-account-profile`'s `PhotoBackdrop`, `tpl-search-panel`, `tpl-date-range-field`, `tpl-record-grid`, `tpl-cascade-form`, `PagePager` of `tpl-listing-grid`. A screen of the shell layout for staff only (`tpl-role-guard`) on `PhotoBackdrop` with `BRAND_CONFIG.profilePhotoSrc` (the personal pages' photo); the task adds `{ label: 'Bookings', link: …, roles: [UserRole.Receptionist] }` to `NAV_ITEMS`.

- **Filter:** the period (nothing chosen at first: every booking until one is chosen, `PRODUCT_CONFIG.domain.desk.defaultPeriod`; past dates allowed), the hotel for one who serves several, the room, the states (`p-multiselect`), a search by a guest's name or phone; in the URL.
- **Cards:** `RecordCard` per booking, one column on phones, two from `md`, three from `xl`; the actions by state come from the view model (skill `booking-front-desk`).
- **Create a booking:** a dialog — Visitor or Customer (`p-selectbutton`), the visitor's name and phone or the customer's e-mail, then the cascade without the location (`tpl-cascade-form`).

## Pattern `staff-admin`

The staff for admins (DEF-UI-09, reference-frontend `staff-page`): `tpl-data-table` on a plain page of the shell layout, admins only (`tpl-role-guard`; `NAV_ITEMS` gets Staff and Reports with `roles: [UserRole.Admin]`). "Add" opens a dialog (e-mail, role, the hotel of a receptionist); tabs Staff and Archive (`SegmentTabs`); `DataTable` with selection and the actions Block, Unblock, Archive, each asking first (DEF-UI-14).

## Pattern `report-builder`

Reports for admins (DEF-UI-10, reference-frontend `reports-page`): a `FilterBar` — the hotel, the report type (`p-select`), the period (`DateRangeField`, no future dates) and "Build" —, then `DataTable` without selection and "Download" (CSV; PDF and Excel later, from the server); "No data to show" instead of the table and "Download" disabled when the report is empty — no booking and no action in the period, even with a row of zeros for every hotel or receptionist (BKG-RPT-001).
