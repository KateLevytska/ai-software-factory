# FE-SPLIT — Smart pages, presentational children

[← FE-COMP](03-components.md) · [Index](README.md) · [FE-STATE →](05-state.md)

Stack `angular22-primeng-tailwind` · 4 rules (1 auto, 3 review). Legend and terms: [Index](README.md#legend).

### FE-SPLIT-01 · review

Pages (`*-page.ts`) are smart: they inject services, own data loading and state, and pass data down.

- **Kept:** `BookTablePage` → `gt-book-table-form` → `gt-tables-list`.

### FE-SPLIT-02 · auto

Components under `components/` and `shared/ui/` are presentational: data in via inputs, intent out via outputs. They do not inject HTTP-backed services, `Router` or `ActivatedRoute`. A service without data access or navigation — one that turns inputs into a view model (run-3, case 59) — may be injected.

- **Fixed:** 29 child components injected services; `reservations-list.ts` injected 5 services + router.

### FE-SPLIT-03 · review

Presentational components may inject only UI-only services (e.g. toast, dialog) when the interaction is purely visual; prefer emitting an output.

### FE-SPLIT-04 · review

A modal's content is a presentational component; the page opens it and handles the result.

- **Fixed:** `table-card` owned a modal with a reservation form.

---

[← FE-COMP](03-components.md) · [Index](README.md) · [FE-STATE →](05-state.md)
