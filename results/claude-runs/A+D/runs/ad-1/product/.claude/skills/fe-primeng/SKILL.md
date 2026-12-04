---
name: fe-primeng
description: Explains how PrimeNG is configured and used on this stack - providePrimeNG with a preset built from the semantic tokens, the CSS layer order for Tailwind v4, per-component imports, pass-through styling and the shared Toast and Confirm services. Use when adding PrimeNG components, theming them or showing toasts and confirmations.
---

# PrimeNG

Rules: FE-PRIME-01 … FE-PRIME-04, FE-TW-03.

## Configuration (`app.config.ts`, once)

```ts
// core/theme/app-preset.ts (skeleton): every colour and corner from the theme's tokens
export const AppPreset = definePreset(Aura, {
  semantic: {
    primary: { 500: 'var(--color-primary)', 600: 'var(--color-primary-hover)', /* other steps mixed from them */ },
    formField: { borderRadius: 'var(--radius-control)', borderColor: 'var(--color-border)', focusBorderColor: 'var(--color-primary)', invalidBorderColor: 'var(--color-danger)' },
  },
  components: { button: { root: { borderRadius: 'var(--radius-control)' } } },
});

// app.config.ts (skeleton)
providePrimeNG({
  theme: { preset: AppPreset, options: { darkModeSelector: '.dark', cssLayer: { name: 'primeng', order: 'theme, base, primeng' } } },
  overlayAppendTo: 'body', // every overlay over the page, never inside a photo page's scrim (DEF-DS-05)
  pt: CONTROL_PASS_THROUGH, // every field and button min-h-control (DEF-DS-01)
});
```

- The preset holds no colour of its own: the generated theme block sets the tokens from the approved brand, so one brand change reaches PrimeNG (FE-PRIME-01, DEF-VAR-01). A task never edits the preset to change a colour.
- The layer order is the one PrimeNG documents for Tailwind v4: utilities stay above component styles, so a utility on a PrimeNG part wins without `!important`.
- Nothing else configures PrimeNG; a field or button never sets its own height, radius or border (DEF-DS-01).

## Using a component

```ts
@Component({
  selector: 'acme-order-filter',
  imports: [Select, FormField],
  templateUrl: './order-filter.html',
})
```

```html
<p-select
  [options]="statusOptions"
  [formField]="filterForm.status"
  [pt]="{ root: { class: 'w-full md:w-60' } }"
/>
```

- Import each PrimeNG component where it is used; no shared "PrimeNG module" barrel (FE-PRIME-03).
- Customise through preset tokens or `pt`; never `!important`, `::ng-deep` or global `.p-*` overrides (FE-PRIME-02). The reference had 1,214 lines of overrides and 310 `!important`.

## Toasts and confirmations (FE-PRIME-04)

`shared/services/toast-service/toast-service.ts` wraps `MessageService` with `success(message)`, `error(message)`, `info(message)`; `shared/services/confirm-service/confirm-service.ts` wraps `ConfirmationService` and returns `Promise<boolean>`. One `<p-toast />` and one `<p-confirmdialog />` live in the root component (`app.ts`), so the pages outside the shell (sign-in, registration) show them too. Pages call these services; presentational children emit outputs instead.

A confirmation has two buttons (DEF-UI-14): `ConfirmService` asks with `rejectVisible: true` — the reject button in the secondary outlined look (`rejectButtonProps: { severity: 'secondary', outlined: true }`), labelled «Скасувати», or «Назад» when the action itself cancels a booking —, `closable: true`, `closeOnEscape: true` and `dismissableMask: true`, so the reject button, the ×, Escape or a click outside answer `false`; the accepting button's text is the action's one word (`PRODUCT_CONFIG.ui.buttonLabelMaxWords`) in the danger look when it destroys (`acceptButtonProps: { severity: 'danger' }`). A dialog with content of its own is `tpl-modal-dialog`, the same way.
