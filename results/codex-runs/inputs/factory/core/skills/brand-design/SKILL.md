---
name: brand-design
description: Shows the Designer how to make a small, usable brand for a web product - an SVG logo and favicon, a palette in one colour scheme, the surfaces content lies on with a readable colour for every role, and a font pair - on top of the assets the product owner provided, and how to answer the owner's own colours. Use for the brand task and every brand change.
---

# A small brand that a theme can use

Checked by: `brand-assets` (the palette, every pair on every surface, the scheme, the accent apart from danger), `scope`.

At the approval the Factory writes your brand into `product.variables.yaml` and generates the theme from it: the tokens (colours, fonts, radii) and a utility for each surface. Make it concrete and checkable.

## The product's name

`brand.name` is the product's name as the customer sees it: every screen shows it from one constant (the header, the footer, the sign-in pages, the page title). It has **one home**: `identity.name` in `product.variables.yaml` (`PRODUCT_CONFIG.identity.name` in every layer). Report exactly that value. The owner changes it only on the brand card (a rename comes to you as a correction); at the approval the Factory writes the approved name back into `identity.name`, and every layer follows.

Never take the name from anything else — not from a logo's wordmark, not from a file name, not from the project's title in a document. When a provided logo's wordmark reads another name than `identity.name`, keep the name and ask the owner one question in `questions`: whether the product's name is the one on the logo (she renames it on the card) or the logo is to be redrawn with the name. Never write the name into a file: `docs/brand/brand.md` is headed `# Brand` and says "the product", and every screen reads the name from `identity.name`.

A logo variant drawn on the brand card reports the name its wordmark reads (→ Brand variants): taking it renames the product, and the Factory writes that name into `identity.name` at the approval.

## Logo and favicon (SVG)

- Plain SVG 1.1: `viewBox`, no external references, no embedded raster images, no scripts, text converted to paths or set in a generic font family.
- Logo: horizontal, a mark plus the name; legible at 32 px high; one file `logo.svg`. A second variant (`logo-dark.svg`) only when the specification asks for a dark theme — a variant nothing shows is dead code in the product.
- Favicon: square `viewBox="0 0 32 32"`, the mark only, bold shapes, readable at 16 px.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1f4e79"/><path d="M9 23V9h4v5h6V9h4v14h-4v-5h-6v5z" fill="#fff"/></svg>
```

## The default picture

`frontend/public/brand/placeholder.svg`: what shows where a record has no photo (DEF-UI-11) — the brand mark centred on a soft neutral background from the palette, in the proportions of the covers (4:3), readable in light and dark theme. Plain SVG like the logo.

## Icons

The icon set is part of the brand and approved with it: the frontend uses only these icons.

- List what needs an icon in the product's own words — the main actions and sections of the specification (search rooms, book, my bookings, sign in, sign out, the areas of each role) — one icon per use. A product with passwords also needs show password (`eye`), hide password (`eye-slash`), and a met and an unmet password requirement (`check`, `times`) for its password field; a product with notifications needs `bell`.
- Take each from the stack's set, `@primeicons/angular`, by its name (`search`, `calendar`, `sign-out`); the gate checks the name against the installed set. Its file in `frontend/public/brand/icons/` comes from the export once the mockups name it (skill `screen-design` → Icons).
- When the brief or the product owner asks for own icons, or the set has nothing fitting, draw an SVG in the brand's style under `frontend/public/brand/icons/<name>.svg` — the mockups and the app name it by that name, `<ht-icon name="<name>">` — (24×24 `viewBox`, `currentColor` strokes and fills — never a colour of its own —, no text; the root `<svg>` has `id="icon"`, so the app draws it with `<use href="…#icon">` in the colour of the text beside it) and name it in `file` instead of `primeIcon`.
- Every value of a closed list the screens show as a symbol has its own fitting icon — each amenity and room feature of a booking product (Wi-Fi, a car for parking, a cup for breakfast, a pool, …): one `use` per value (`amenity wifi`). One check mark for all of them, or an icon only for some, is not an icon set.
- Report them in `brand.icons`: at the approval the Factory writes them into `product.variables.yaml` → `brand.icons`, their one home.

## Photos

A photo the product owner put into `frontend/public/brand/` is a decision: it fills a slot of a page pattern of the frontend stack (`fe-ui-patterns`). The frontend places it by what you report; it does not guess.

| Slot (`use`)          | Where it is shown                                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| `auth-background`     | full-screen background of the sign-in and registration pages (pattern `auth-split`)                         |
| `hero-background`     | banner of the home page (pattern `home-showcase`)                                                           |
| `profile-background`  | background of the personal pages: the profile (pattern `account-profile`) and the front desk (`staff-desk`) |
| `resource-background` | background of the resources' pages, e.g. hotels' (patterns `resource-details`, `resource-catalog`)          |

- Look at each photo. `focus` is the side with its subject (a bed and a window: `right`); `contentSide` is the calm, empty side where the form lies (a dark wall: `left`). They are never the same side.
- Every provided raster photo is named once in `brand.photos`; one photo per slot. A photo that fits no slot is a `questions` entry, not an ignored file.
- Keep the files as they are: no cropping, recolouring or overlays baked in. The page adds the gradient that keeps text readable.
- Report them in `brand.photos` only: at the approval the Factory writes them into `product.variables.yaml` → `brand.photos`, their one home.

```json
"photos": [
  { "use": "auth-background", "file": "frontend/public/brand/auth-background.webp", "focus": "right", "contentSide": "left" }
]
```

## Palette

| Name                     | Use                                                            |
| ------------------------ | -------------------------------------------------------------- |
| primary                  | the brand colour: the main action, links, focus                |
| accent                   | a second hue for highlights, only where the scheme has one     |
| neutral (and its steps)  | text, secondary text, borders, surfaces                        |
| success, warning, danger | states (a booking confirmed, cancelled); never the only signal |
| scrim                    | the overlay laid over photos                                   |
| background               | the pages' background: the surface `page` lies on it           |

Take `primary` from a provided logo and `scrim` — a dark tone the text on a photo sits on — from the provided photos (required when the brand has photos). `background` is always named: the owner may change it on the approval card like `primary` and `scrim` (DEF-UI-04), so the page surface of the light theme names `background`, never a step of `neutral` or a hex, and the theme's page background (`--color-background` on the Angular stack) takes its value. Give hex values only. Name every colour a surface uses (`neutral-600`, `glass`), so a change of one value changes every pair it is in. A palette colour nothing uses is not in the palette: an accent the theme never applies misleads the owner.

The hover of the main action follows `primary`: the Factory sets `--color-primary-hover` one OKLCH lightness step darker (`designSystem.hover` in the defaults; a very dark primary gets lighter instead). Name `primary-hover` in the palette only when the brand needs another shade.

## Harmony (`brand.harmony`)

One scheme, counted from `primary` on the colour wheel (HSL hue, as design tools show it): `monochromatic` (one hue), `analogous` (±30°), `complementary` (+180°), `split-complementary` (+150°, +210°) or `triadic` (+120°, +240°). A chromatic colour more than 30° from every hue of its scheme is reported by the gate unless `harmony.exceptions` names it with a `reason` and a `note`:

| reason        | When                                                                                            |
| ------------- | ----------------------------------------------------------------------------------------------- |
| `semantic`    | its hue is a meaning (error red, success green); named so it is not mistaken for a brand colour |
| `owner-logo`  | it is the owner's logo colour or a colour the owner chose and kept                              |
| `owner-photo` | it is taken from the owner's photos                                                             |
| `contrast`    | no colour of the scheme reaches the contrast it needs there                                     |

Greys (OKLCH chroma below 0.04) fit every scheme; `success`, `warning`, `danger`, `error` and `info` are semantic by name.

- **60-30-10.** About 60% of a screen is neutral surfaces, 30% secondary tones (text, borders, cards), 10% the brand colour — only for the main action, highlights and focus. A brand colour on everything stops pointing at anything.
- **Even steps.** Colours of the same level (the hover of each action, the soft backgrounds of the states) have about the same lightness and chroma in OKLCH, so none looks louder than the others; `hsl()` lightness does not do this (a yellow and a blue of the same `hsl` lightness differ a lot to the eye).
- **Semantic colours** keep their hue but take the palette's lightness and chroma, so they sit in the same family.
- **The accent is never the danger's hue.** An accent within 30° of `danger` reads as a warning on every screen, and the gate reports it. With a red or orange `primary`, choose a scheme whose accent is another hue (`complementary`, `split-complementary`, `triadic`), not `monochromatic`. Only the owner's own colour may stay there (`owner-logo`).

`harmony.notes` is the short report the owner reads on the approval card: the scheme and why, the 60-30-10 roles, and each colour that leaves the scheme — which colour, why (the reason above, in words), and the colour you propose instead when the reason does not hold. `docs/brand/brand.md` tells the same story by role names (→ The brand's document).

## Surfaces (`brand.surfaces`)

A colour is readable only on something. Name every surface content lies on, per theme of the product (`light`; `dark` only when the specification has a dark theme), and the colour of each role used on it — a palette name or a hex value:

| Role                                                     | Measured against | Needs |
| -------------------------------------------------------- | ---------------- | ----- |
| `text`, `text-secondary`, `link`, `danger`               | the surface      | 4.5:1 |
| `outlined-action` (label and edge of an outlined button) | the surface      | 4.5:1 |
| `border`, `icon`, `focus`, `primary` (a filled button)   | the surface      | 3:1   |
| `text-inverse` (the label on the filled button)          | `primary`        | 4.5:1 |

The role names are the colour tokens of the product's theme (`--color-text-secondary`, `--color-danger`, `--color-primary`, `--color-text-inverse`…), so the brand, the gate, the approval card and the code say the same. The **page** — the light surface on `background` — sets those tokens: at approval the Factory writes its colours into `product.variables.yaml`, and the generated theme block gives them to every screen. A role the page does not name keeps the skeleton's colour.

The surfaces are the ones the stack draws, named exactly so (another name has no utility, so nothing can lie on it):

| Surface                | What lies on it                                                                    | Utility     |
| ---------------------- | ---------------------------------------------------------------------------------- | ----------- |
| `page`                 | the page background                                                                | `on-page`   |
| `canvas`               | a card and a dialog (a dialog lies on canvas)                                      | `on-canvas` |
| `glass-on-photo-dark`  | a translucent card over a photo, as it looks over the photo's darkest tone         | `on-glass`  |
| `glass-on-photo-light` | the same card over the photo's lightest tone                                       | `on-glass`  |
| `scrim`                | text and controls on the overlay over a photo                                      | `on-scrim`  |
| `header`               | the header (the shell draws it from here, and the approval card shows it as it is) | `on-header` |
| `footer`               | the footer, likewise                                                               | `on-footer` |

Name each one the product shows. Each may name any role of the table above: `text`, `text-secondary`, `link`, `danger`, `outlined-action`, `border`, `icon`, `focus`, `primary`, `text-inverse`. The two glass surfaces are where an outlined pink button on a grey glass card fails: name both. A pair on a surface over the photos (`background: scrim`) needs its floor **+ 0.5** (5:1 for text, 3.5:1 for large text and controls): a real photo is lighter in places than the scrim's tone, so a pair that just passes on the tone fails on the photo. The gate measures every pair and fails one below its floor, naming a colour that would pass; fix it by a colour value, by another colour for that role on that surface (a filled main action instead of an outlined one), or by a different surface (a more opaque card).

```json
"surfaces": [
  { "name": "page", "theme": "light", "background": "background",
    "colours": { "text": "neutral", "text-secondary": "neutral-600", "link": "primary", "border": "neutral-300", "primary": "primary", "text-inverse": "#ffffff", "danger": "danger" } },
  { "name": "glass-on-photo-dark", "theme": "light", "background": "#cfcbc7",
    "colours": { "text": "neutral", "primary": "primary", "text-inverse": "#ffffff" } },
  { "name": "scrim", "theme": "light", "background": "scrim", "colours": { "text": "#ffffff", "danger": "#ff9b9b" } },
  { "name": "header", "theme": "light", "background": "background", "colours": { "text": "neutral", "border": "neutral-300", "primary": "primary" } },
  { "name": "footer", "theme": "light", "background": "neutral", "colours": { "text": "#ffffff", "text-secondary": "neutral-200", "border": "neutral-700" } }
]
```

The Factory generates from each surface one utility (`on-<surface>`, both glass surfaces `on-glass`) that sets these colours for what lies on it — the header and footer also `surface-header` and `surface-footer` with their background —; a template picks the surface, never a colour.

## The owner's colours

The owner may change any colour on the approval card (DEF-UI-04) and may not know what goes with what. The card measures a changed colour at once against your surfaces and scheme, shows what it breaks and a colour that would fit, and asks the owner to reconsider. When the owner keeps it, it comes back to you as a binding decision with what it breaks: keep the owner's colour exactly, adapt the rest around it (the other colours, the surfaces' backgrounds, which colour a role uses), name it in `harmony.exceptions` (`owner-logo`) when it leaves the scheme, and say in `harmony.notes` what you changed for it and what stays a compromise. Do not argue a kept colour a second time.

The owner may also choose another scheme on the card. It comes back to you as a binding decision: set `harmony.scheme` to it, keep every colour she changed, move the other colours into the scheme, and name it in `harmony.notes`.

## Brand change

A brand change starts from the approved brand (`product.variables.yaml` → `identity.name` and `brand`, the variants the owner chose included) and reports it whole in `brand`, with the change in it. At the approval the Factory writes it into `product.variables.yaml` and generates the theme from it, so the screens follow the brand without a frontend task. Never edit the theme's files (`frontend/src/styles.css`, `frontend/src/app/core/theme/`): the Factory writes them, and a hand edit is overwritten. A fix that needs a new token or another class in a template is a proposal in the report for a frontend task.

## Fonts

Choose the heading font and the body font from the Factory's font list below (DEF-DS-08) and report each by its family name, exactly as the list writes it: `"fonts": { "heading": "Playfair Display", "body": "Inter" }`. Every family of the list has Cyrillic, so it serves a Ukrainian product. Pair a heading font with a body font that reads well in long text; one family for both is fine.

The Factory builds everything else from the names: the theme's `--font-heading` and `--font-sans` (the family, then the fallback of its kind), the Google Fonts links in the head of `frontend/src/index.html` and those the prototype loads. Never write a font stack, a font's address or a `<link>` yourself. A family outside the list is not loaded: the product keeps the Factory's default font.

The owner may choose other fonts from the list on the brand card. Her choice comes back as a binding decision: keep it exactly.

<!-- font-list:start (generated from factory/core/defaults/fonts.yaml; never edit by hand) -->

- `sans-serif` (then `ui-sans-serif, system-ui, sans-serif`): Inter, Roboto, Open Sans, Montserrat, Manrope, Nunito, Rubik, Noto Sans, Source Sans 3, IBM Plex Sans, Fira Sans, Raleway, Exo 2, Jost, Golos Text, Onest, Unbounded, Oswald
- `serif` (then `ui-serif, Georgia, serif`): Playfair Display, Lora, Merriweather, Noto Serif, IBM Plex Serif, Cormorant Garamond, Alegreya, EB Garamond, Roboto Slab, Literata, Source Serif 4
- `display` (then `ui-sans-serif, system-ui, sans-serif`): Comfortaa

Each is loaded in the weights 400, 500, 600, 700.

<!-- font-list:end -->

## The brand's document (`docs/brand/brand.md`)

The brand's values have one home: `product.variables.yaml`. At the approval the Factory writes your `brand`, with every change the owner made on the card, into `identity.name` and `brand` (`colors`, `fonts`, `surfaces`, `logo`, `favicon`, `icons`, `photos`), and every layer reads them from there. A value copied into a document stays behind when the owner changes it.

So `docs/brand/brand.md` describes the brand's intent only, headed `# Brand`:

- the mood and where it comes from (the owner's photos, her logo, the brief);
- why this scheme, and which role (`primary`, `accent`, `scrim`, `background`, the neutral steps) goes where and why — the 60-30-10 split by role names;
- the compromises, and what the owner would have to change to lift one;
- the logo's clear space and minimum size, in proportions of the mark;
- what not to do.

It never holds a colour value, a font's family, the product's name, or the path of the logo, the favicon, an icon or a photo: name a colour by its role, a font by its character ("a geometric sans for the headings"), the product as "the product".

## Result

`name` is the value of `identity.name`, exactly (→ The product's name); the example shows where it comes from, not a name.

```json
{
  "brand": {
    "name": "<identity.name>",
    "palette": { "primary": "#1f4e79", "accent": "#c9822b", "neutral": "#292929", "neutral-600": "#575757", "neutral-300": "#8a8a8a", "danger": "#b91c1c", "background": "#ffffff", "scrim": "#1e252c" },
    "harmony": {
      "scheme": "complementary",
      "notes": "Deep blue for trust; its complement, warm amber, only for highlights (10%). Greys carry text and surfaces. Danger keeps its red (semantic).",
      "exceptions": []
    },
    "surfaces": [
      { "name": "page", "theme": "light", "background": "background", "colours": { "text": "neutral", "text-secondary": "neutral-600", "link": "primary", "border": "neutral-300", "primary": "primary", "text-inverse": "#ffffff", "danger": "danger" } },
      { "name": "scrim", "theme": "light", "background": "scrim", "colours": { "text": "#ffffff" } }
    ],
    "fonts": { "heading": "Montserrat", "body": "Inter" },
    "logo": "frontend/public/brand/logo.svg",
    "favicon": "frontend/public/brand/favicon.svg",
    "notes": "Deep blue for trust, warm amber for highlights."
  },
  "artifacts": [{ "type": "brand", "path": "docs/brand/brand.md" }]
}
```

## Brand variants

A run of kind `Brand variants` comes from the brand card — a run of the brand task itself, on its branch, while the brand waits at its gate (not a task of its own): the owner looked at one item of the brand — the logo, the favicon, a colour or an icon — and wrote what she wants instead (the task's description quotes her). Draw **three** different answers to her words, and only for that item: the rest of the brand stays as it is, and so does `brand`.

- **An icon**: three PrimeIcons of the stack's set by name (`primeIcon`), or own SVGs drawn like the other icons of the brand (24 × 24, `stroke="currentColor"`, no fill colour of their own) under `frontend/public/brand/variants/icon-<use>/v1.svg`…
- **The logo**: three SVG documents under `frontend/public/brand/variants/logo/`, readable at the logo's minimum size (32 px high). The colours, the favicon and the name follow the logo, so each variant also brings, from the same mark: its `favicon` (an SVG under `variants/favicon/`, readable at 16 px), its `palette` — the roles its colours fill (`primary`, `accent`, others it sets), each kept readable on every surface it lies on (WCAG 2.2 AA; a mark colour too light for text gives a darker shade of it, → Harmony) — and its `name`: the name its wordmark reads, `identity.name` unless the owner's words name another (asked for "PickMe, dark blue", the wordmark and `name` read `PickMe`). Taking the variant puts all four in place: the product is renamed at the approval.
- **The favicon**: three SVG documents under `frontend/public/brand/variants/favicon/`, drawn from the logo the task names as the logo now, readable at 16 px.
- **A colour**: three hex values (`colour`) that go with the logo the task names, keep the colour's role readable on every surface it lies on (WCAG 2.2 AA) and stay in the palette's scheme, unless she asked to leave it.

Each variant has its id (`v1`, `v2`, `v3`) and a `note` of one line: what makes it different. Report:

```json
{
  "brandVariants": {
    "item": "icon:amenity wifi",
    "variants": [
      { "id": "v1", "primeIcon": "wifi", "note": "The stack's own Wi-Fi sign" },
      { "id": "v2", "file": "frontend/public/brand/variants/icon-amenity-wifi/v2.svg", "note": "Rounded arcs, lighter stroke" },
      { "id": "v3", "file": "frontend/public/brand/variants/icon-amenity-wifi/v3.svg", "note": "A dot and two arcs, like the other amenities" }
    ]
  },
  "changedFiles": [
    { "path": "frontend/public/brand/variants/icon-amenity-wifi/v2.svg", "change": "added" },
    { "path": "frontend/public/brand/variants/icon-amenity-wifi/v3.svg", "change": "added" }
  ]
}
```

The owner takes one on the card; the Factory puts it in place of the item, and she ticks it again.
