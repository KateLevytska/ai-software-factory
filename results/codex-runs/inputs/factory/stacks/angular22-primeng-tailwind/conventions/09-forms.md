# FE-FORM — Forms

[← FE-ERR](08-errors.md) · [Index](README.md) · [FE-ROUTE →](10-routing.md)

Stack `angular22-primeng-tailwind` · 5 rules (2 auto, 3 review). Legend and terms: [Index](README.md#legend).

### FE-FORM-01 · auto

New forms use **Signal Forms** (stable since Angular 22): a typed model `signal<T>()`, `form(model, schema)` from `@angular/forms/signals`, and the `[formField]` directive in templates. Never read values through string paths such as `form.get('x')?.value`.

- **Fixed:** untyped reactive `fb.group(...)` in 16 files; values read via `.get('x')?.value`.

### FE-FORM-02 · review

Validation lives in the form's schema function (`required`, `email`, `minDate`, `validate(...)`, `debounce(...)`); reusable schema parts and cross-field rules (e.g. check-out after check-in) are exported functions in `validators/` with a spec.

### FE-FORM-03 · review

Reusable form controls in `shared/ui/` implement the Signal Forms custom-control contract (a `value` model, e.g. `FormValueControl<T>`), not `ControlValueAccessor`; they never take the parent form as an input. The exact interface is verified against the pinned Angular version when the sandbox is scaffolded.

- **Kept:** reusable form controls as shared components (implemented with `ControlValueAccessor` in the reference).
- **Fixed:** `gt-input` took `parentForm` + `formControlName`.

### FE-FORM-04 · auto

One forms API per project: Signal Forms. `ReactiveFormsModule`, `FormBuilder` and template-driven `ngModel` are not used in new code.

### FE-FORM-05 · review

Client validation mirrors domain rules for UX only; the server remains the authority, and its errors are displayed (FE-ERR-03).

Every e-mail field, including sign-in, has explicit format validation using the reusable regular expression of BKG-AUTH-002 in the Signal Forms schema; every password field checks the expression of BKG-AUTH-003 the same way. `required`, `type="email"` or native browser constraints alone do not satisfy this rule, especially with `novalidate`. Invalid input displays a field error and must not send an HTTP request. The API validates the agreed format independently.

When adapting a reference product, preserve its validation behaviour unless an owner-approved change explicitly supersedes it; password length and complexity are the domain default (BKG-AUTH-003) and are never relaxed. Keep frontend validation, backend schemas and the API contract consistent; a framework migration is not permission to change accepted inputs.

---

[← FE-ERR](08-errors.md) · [Index](README.md) · [FE-ROUTE →](10-routing.md)
