# FE-TW — Tailwind CSS v4

[← FE-AUTH](11-auth-roles.md) · [Index](README.md) · [FE-PRIME →](13-primeng.md)

Stack `angular22-primeng-tailwind` · 10 rules (6 auto, 4 review). Legend and terms: [Index](README.md#legend).

The grid and tokens of the reference (`src/styles/_variables.scss`, `_containers.scss`, `_typography.scss`) move into `@theme` in `styles.css`.

### FE-TW-01 · auto

`styles.css` is the only global stylesheet: `@import 'tailwindcss'; @plugin 'tailwindcss-primeui'; @source '../public/mockups/*.html';` followed by `@theme` tokens and a `@custom-variant dark`. No SCSS, no `src/styles/` partials. The `@source` line stays: the designer's mockups are drawn with the theme's classes, and Tailwind builds only the classes it finds in its sources.

### FE-TW-02 · review

Spacing uses Tailwind's default scale (`--spacing: 0.25rem`), which matches the reference 4px grid (`$space-4…$space-120` → `1…30`; 14px/18px → `3.5`/`4.5`).

### FE-TW-03 · auto

Colours are semantic tokens, never raw palette values in templates: `--color-text`, `--color-text-secondary`, `--color-text-tertiary`, `--color-primary`, `--color-primary-hover`, `--color-border`, `--color-canvas`, `--color-background`, `--color-danger`, `--color-danger-soft`, `--color-success`, `--color-success-soft`, `--color-warning`, `--color-warning-soft`, `--color-info-soft`, `--color-link`, `--color-scrim` (a dark tone of the brand laid over photos, FE-UI-03), `--color-text-inverse` (the label on a filled action), `--color-focus`, and each surface's background (`--color-header`, `--color-footer`; a dialog and a drawer lie on `--color-canvas`, like a card). Their values, and every surface's `on-<surface>` utility that sets the roles for what lies on it (`on-scrim` sets `--color-danger` to the scrim's own, so templates still write `text-danger`), are the block the Factory generates at the end of `styles.css` from `product.variables.yaml` → `brand.colors` and `brand.surfaces` (skill `fe-tailwind-theme`): no task writes a colour value or an `on-<surface>` there. PrimeNG components take their colours from the preset (`primary` = accent); the names `primary` and `surface` belong to the `tailwindcss-primeui` plugin and are not redefined. Domain statuses (e.g. a booking state) map to the generic `-soft` tokens in the domain's UI skill, not to new stack tokens.

- **Kept:** values of `body.light`/`body.dark`.

### FE-TW-04 · review

No dark theme unless the specification has one (FE-CQ-18). When it has: `@custom-variant dark (&:where(.dark, .dark *))`, the token overrides under `.dark` and the theme switch that sets it, in the same task; components never write `dark:` colour pairs when a semantic token exists.

### FE-TW-05 · review

Page container: `mx-auto w-full px-4 md:px-10 py-6` (reference `.container`: `24px 40px`, `0 16px` below 768px). Provided once by the layout shell.

### FE-TW-06 · review

Typography is a fixed scale of `@theme` text tokens (`--text-body-sm` 12/16, `--text-body` 14/24, `--text-lead` 18/32, `--text-title` 24/40, …) mapped from the reference `.p-12…p-24` classes.

### FE-TW-07 · auto

No arbitrary values (`w-[37px]`, `text-[#00ad0c]`) and no `@apply`; add a token instead.

### FE-TW-08 · auto

Class order is enforced by `prettier-plugin-tailwindcss`. A template element with more than ~12 utilities is a signal to extract a component.

### FE-TW-09 · auto

An element's colour comes from one place. A `[class.x]` binding never sets a background, text or border colour that the element's static `class` already sets: both utilities apply and the stylesheet's order decides, not the condition. Give each state its whole look from an enum and bind it once: `[class]="page.current ? look.Current : look.Other"` with `Current = 'bg-primary text-text-inverse'`, `Other = 'bg-canvas text-text'`.

- **Why:** run-6, the current page of the pager was white text on white (`bg-canvas text-text` plus `[class.bg-primary]`, `[class.text-text-inverse]`).

### FE-TW-10 · auto

Corners and control sizes come from the product's variables, never from Tailwind's own scale: `rounded-control` (buttons, fields, chips), `rounded-card` (cards, panels, dialogs), `rounded-badge` (badges, avatars, round buttons) and `rounded-none`; a control's height `h-control`, an icon button `size-control`. The generated block of `styles.css` sets them from `brand.corners` (rounded or square) and DEF-DS-01, so one choice of the owner changes every corner of the product.

- **Why:** run-8, REQ-37 and BUG-06/13: seven different radii and control heights written into templates; the owner's «square» option could not reach them.

---

[← FE-AUTH](11-auth-roles.md) · [Index](README.md) · [FE-PRIME →](13-primeng.md)
