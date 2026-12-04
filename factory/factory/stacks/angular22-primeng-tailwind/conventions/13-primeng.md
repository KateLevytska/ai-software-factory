# FE-PRIME — PrimeNG

[← FE-TW](12-tailwind.md) · [Index](README.md) · [FE-TEXT →](14-ui-text-a11y.md)

Stack `angular22-primeng-tailwind` · 6 rules (3 auto, 3 review). Legend and terms: [Index](README.md#legend).

### FE-PRIME-01 · review

PrimeNG is configured once in `app.config.ts` with `providePrimeNG({ theme: { preset, options: { darkModeSelector: '.dark', cssLayer: { name: 'primeng', order: 'theme, base, primeng' } } } })` (the PrimeNG-documented order for Tailwind v4, so Tailwind utilities override component styles); the preset extends a PrimeNG base preset and reads every colour and corner from the theme's tokens (`var(--color-primary)`, `var(--radius-control)`), never a value of its own; `overlayAppendTo: 'body'` and the skeleton's `pt` (one control height) are set there too.

- **Fixed:** no preset; 1214 lines of global overrides.

### FE-PRIME-02 · auto

No `!important`, no `::ng-deep`, no global overrides of `.p-*` classes; customise via preset tokens or the component's `pt` (pass-through) API.

- **Fixed:** 310 `!important`, 3 `::ng-deep`.

### FE-PRIME-03 · auto

PrimeNG components are imported per component (standalone imports), not via a shared barrel.

### FE-PRIME-04 · review

Toasts and confirmations go through one `ToastService` / `ConfirmService` in `shared/services/` wrapping PrimeNG `MessageService` / `ConfirmationService`.

- **Kept:** `ToastService`.

### FE-PRIME-05 · review

Icons come only from the approved brand (`PRODUCT_CONFIG.brand.icons`, generated from `product.variables.yaml`; gate `brand`), drawn from its folder `frontend/public/brand/icons/` by the icon component (`<ht-icon name="search">`, FE-UI-07): the designer exports the PrimeIcons the mockups name there and draws own icons there. An icon the set lacks is a handback to the designer (`Brand change`), never an icon picked on the way (run-3, case 46).

- **Decided (21.11, RC-001):** an icon a stack template uses (eye and eye-slash of the password field, the bell, images) is in the set already: the brand gets every icon of the templates its pages require. It is no finding and no handback.

### FE-PRIME-06 · auto

`MessageService` and `ConfirmationService` are imported from `primeng/api` only in `shared/services/` (the one `ToastService` and `ConfirmService` that wrap them, FE-PRIME-04) and in `app.config.ts`, which provides them. Everything else injects the wrapper.

### FE-PRIME-07 · auto

A button's look is its variant, never its classes: a PrimeNG button (`pButton`, `<p-button>`) is primary by default, secondary with `[outlined]`, danger with `severity="danger"`, an action written as a link with `[text]`; its height, corners, border, background, padding and text colour come from the preset and the skeleton's `pt` (DEF-DS-01). A class on it may lay it out (`w-full`, `sm:w-auto`, a margin), never restyle it.

- **Why:** run-8 BUG-06, BUG-10: 56 buttons with `h-9`…`h-12`, five radii and a danger look written as classes (`h-11 border-error text-error`) over an outlined button.

---

[← FE-TW](12-tailwind.md) · [Index](README.md) · [FE-TEXT →](14-ui-text-a11y.md)
