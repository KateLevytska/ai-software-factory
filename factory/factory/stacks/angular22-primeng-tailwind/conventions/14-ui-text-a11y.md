# FE-TEXT — UI text and accessibility

[← FE-PRIME](13-primeng.md) · [Index](README.md) · [FE-PERF →](15-performance.md)

Stack `angular22-primeng-tailwind` · 6 rules (2 auto, 4 review). Legend and terms: [Index](README.md#legend).

### FE-TEXT-01 · review

User-facing strings live in `*.constants.ts` text objects per feature (or i18n when enabled); templates bind them via a `protected readonly` field.

- **Kept:** `ButtonText`, `FormPlaceholders`.

### FE-TEXT-02 · review

Interactive elements are native (`button`, `a`) or PrimeNG components; every icon-only control has `aria-label`; every form control has a label.

- **Lint:** FE-TEXT-04 covers the static structure and template accessibility rules. The reviewer checks the meaning of names and labels, and that actions use buttons and navigation uses links.
- **Decided (21.11, RC-004):** a toggle may both change its name and set `aria-pressed` (the password field's show/hide button does); that is no finding.

### FE-TEXT-03 · review

Focus is visible; dialogs trap and restore focus (PrimeNG default, not disabled).

### FE-TEXT-04 · auto

Static semantic HTML: every `img` has an `alt` attribute or binding (`alt=""` is allowed for decorative images), every `button` has an explicit valid `type`, and every `a` has `href` or `routerLink` (attribute or binding). A heading uses `h1`–`h6`, not `role="heading"` on a `span`, `div` or another tag. A statically empty heading, including whitespace-only text, is rejected. Template accessibility rules also check keyboard events, focusability and label associations. A binding's actual value and the meaning of text are checked on the running product; static presence is not proof of a correct value.

### FE-TEXT-05 · review

Text that introduces a page, section or subsection is a semantic `h1`–`h6`, never only a styled `span` or `div`. Reviewers judge that intent: CSS size or a class name alone does not prove something is a heading. On each assembled page QA checks one visible page `h1`, meaningful non-empty headings and a logical hierarchy without skipping levels while descending (`h1` → `h2` → `h3`; returning from `h3` to `h2` is allowed). Check after the page settles, including headings rendered by child components. A heading fragment in a component is not required to start with `h1` by itself.

### FE-TEXT-06 · auto

A price is shown only through the shared price formatter in the product's currency (the owner's setting, DEF-PRC-01): no template or text constant writes a currency symbol or word (`₴`, `грн`, `UAH`, `EUR`, `€`, `$`).

- **Fixed (run-6):** cards and dialogs wrote «грн» while the AC said ₴ and the settings EUR (F-08, F-09, F-12).

---

[← FE-PRIME](13-primeng.md) · [Index](README.md) · [FE-PERF →](15-performance.md)
