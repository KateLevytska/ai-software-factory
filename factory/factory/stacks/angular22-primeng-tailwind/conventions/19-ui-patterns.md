# FE-UI — Page patterns

[← FE-CQ](18-code-quality.md) · [Index](README.md)

Stack `angular22-primeng-tailwind` · 8 rules (3 auto, 5 review). Legend and terms: [Index](README.md#legend). The analyst says what a screen is (`Task.ui`: pattern, primary action, what is seen first, states); these rules say how a screen of that kind is laid out, so screens of one product look like one product.

### FE-UI-01 · review

A screen whose task names a page pattern (`ui.pattern`) follows that pattern of the skill `fe-ui-patterns`: its regions, their order, sizes and breakpoints. It deviates only where an acceptance criterion requires it, and says so in the result.

### FE-UI-02 · review

The screen shows the task's `ui.primaryAction` as its only primary (filled) button; every other action is secondary, text or a link. What `ui.emphasis` names is the most prominent content, in that order, and every state in `ui.states` is visible as described.

### FE-UI-03 · review

A brand photo appears only in the slot the brand gives it (`brand.photos[].use`), served from `/brand/` as provided, as a decorative `img` (`alt=""`, `object-cover`) positioned by its `focus`. Text on a photo stays readable through the `scrim` colour token laid over the photo's `contentSide`, never through a darkened copy of the file.

- **Decided (21.11 and 23.11, RC-002):** the colours on a surface — the scrim, the text and error tones on it, their contrast — are the designer's (DEF-DS, brand `surfaces`), not the executor's. The executor uses the surface's colour context (`on-scrim`); a contrast below AA there is a handback to the designer (`Brand change`), never a token the executor invents.

### FE-UI-04 · review

The layout shell has two layouts: the shell layout (header, page gutter, content) is the parent route of the product's screens; pages of a full-screen pattern (`auth-split`) are routes outside it, so nothing of the shell covers them.

### FE-UI-05 · review

A screen is built from the approved design: its mockup (`frontend/public/mockups/<screen>.html`) is made of the design system's components (`components.html`, `docs/design/components.md`), and the screen uses the shared components of the same tags (`<ht-button variant="primary">` in the mockup is `<ht-button [variant]="ButtonVariant.Primary">` in the page), in the mockup's order and layout classes. A button, field, card, badge, icon or state the design system has is never drawn again in a feature; a piece the design system lacks is a question to the designer, not a local copy. A place of a variable the mockup marks in a text (`<data value="email">`, DEF-DS-06) is that variable in the page, never the sample. The tags, semantic elements and classes are the mockup's (DEF-DS-07): one the mockup lacks, or one changed or dropped, is a defect — in a screen and in a shared component against its template; a library-based component (`data-base="p-…"`) is that PrimeNG component with the template's classes through the preset or `pt`, its inner DOM the library's.

### FE-UI-06 · auto

No inline `<svg>` in a feature's template: icons come from the brand's folder through the icon component of the design system, as in the mockup (`<ht-icon name="…">`).

### FE-UI-07 · auto

Every icon a template names — `<ht-icon name="…">` or a component's `icon="…"` — is a file of the brand's folder, `public/brand/icons/<name>.svg`: the designer exports there every icon the mockups name, and the icon component draws each by its name (`<use href="/brand/icons/<name>.svg#icon">`). An icon without its file draws nothing — an empty gap where the mockup has the icon — and is a handback to the designer, never a file the frontend adds.

### FE-UI-08 · auto

Pagination controls (page numbers, prev/next buttons) are hidden when the total number of items fits on a single page. When there are two or more pages the controls appear as before. This applies to every paginated list and table in the product.

---

[← FE-CQ](18-code-quality.md) · [Index](README.md)
