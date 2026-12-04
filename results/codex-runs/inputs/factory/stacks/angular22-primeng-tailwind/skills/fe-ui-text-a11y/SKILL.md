---
name: fe-ui-text-a11y
description: Keeps user-facing text in per-feature constants and makes every view accessible - native interactive elements, labels, aria for icon buttons, visible focus and dialog focus handling. Use whenever a template shows text or has something the user can click, type into or open.
---

# UI text and accessibility

Rules: FE-TEXT-01 … FE-TEXT-05, FE-NAME-07.

## Text constants (FE-TEXT-01)

```ts
// feature/order-history/models/order-history.constants.ts
export const ORDER_HISTORY_TEXT = {
  title: 'My orders',
  cancel: 'Cancel order',
  noOrders: 'You have no orders yet.',
  loadFailed: 'Orders could not be loaded.',
} as const;
```

```ts
protected readonly text = ORDER_HISTORY_TEXT;
```

- No user-facing string literals in templates or components; messages for validators and toasts come from the same object.
- Shared wording (buttons like "Save", "Cancel") lives in `shared/models/common-text.constants.ts`.
- When the project enables i18n, these objects become the source for translation keys; the structure stays the same.

## Prices (FE-TEXT-06)

Every price goes through the one shared formatter of the skeleton, `shared/utils/format-price.util.ts` (`formatPrice(amount, currency, locale)` with `inject(LOCALE_ID)`: `Intl.NumberFormat`, `style: 'currency'`; the skeleton's `app.config.ts` provides `LOCALE_ID` from `PRODUCT_CONFIG.identity.locale`, the owner's setting, and registers its formats from the generated `locale.config.ts`: no task writes either) with the `currency` the API returns — the product's setting the owner chose (DEF-PRC-01). No template or text constant writes ₴, «грн», EUR or $; a text with a price is a function of the formatted price (`perNight: (price: string) => `${price} / ніч``).

## Accessibility checklist (FE-TEXT-02, FE-TEXT-03)

- [ ] Page and section headings use semantic `h1`–`h6`, not a styled `span` or `div`; meaningful text and the complete page hierarchy are checked under FE-TEXT-05.
- [ ] Links have `href` or `routerLink`; a button performs an action.
- [ ] Clickable things are `<button type="button">`, `<a [routerLink]>` or a PrimeNG component — never a `div (click)`.
- [ ] Icon-only buttons have `aria-label` from the text constants — the close button of every `p-dialog` too (`closeAriaLabel`).
- [ ] Every input has a `<label>` (or `aria-labelledby`) as its accessible name. It is visible unless the product's `brand.fieldLabels` is `hidden` (DEF-DS-04): then the label is `sr-only`, the placeholder names the empty field and a number shows its unit («1 гість»); a placeholder alone, without a label, is never the name.
- [ ] Error messages are associated with their field and announced (`role="alert"` or `aria-live="polite"` on the message container).
- [ ] Focus is visible (`focus-visible:` utilities) and never removed with `outline-none` alone.
- [ ] Dialogs keep PrimeNG's focus trap and return focus to the trigger.
- [ ] Images have meaningful `alt`, or `alt=""` when decorative.
- [ ] Colour is not the only signal for a state; add text or an icon.
- [ ] Tab order follows the visual order; no positive `tabindex`.

## Don't

```html
<div class="cursor-pointer" (click)="open()"><img src="icon.svg" /></div>
<input placeholder="Email" /> <!-- a placeholder and no label: no accessible name -->
```
