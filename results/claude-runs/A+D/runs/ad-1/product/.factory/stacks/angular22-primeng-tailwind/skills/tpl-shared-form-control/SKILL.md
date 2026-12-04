---
name: tpl-shared-form-control
description: Scaffolds the reusable form fields of a product for Signal Forms - a field frame (label, hint, errors), a text field (text, e-mail) and a password field with a show/hide toggle on one base class - and the shared e-mail and password rules of the domain. Use for the first form of a product; every later form binds these fields.
---

# Shared form fields

Rules: FE-FORM-02, FE-FORM-03, FE-FORM-05, FE-TEXT-02, FE-STRUCT-02.

Domain rules: BKG-AUTH-002, BKG-AUTH-003. Factory defaults: DEF-ACC-01…06, DEF-FLD-01…05 (skill `factory-defaults`).

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-shared-form-control --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-shared-form-control"`; `next` lists the follow-up edits. It never overwrites a file: when `shared/ui/text-field/` exists, the fields are there — use them.

## Options

None: one set of fields per product.

## Creates

```
shared/
  ui/field-frame/              FieldFrame: label for the input (sr-only when brand.fieldLabels is hidden, DEF-DS-04;
                               the field then puts the label in its placeholder), projected input, hint, errors (aria-live);
                               an element marked fieldAside sits right of the label
  ui/base-text-control/        BaseTextControl (abstract): FormValueControl<string> — value, errors,
                               touched, disabled, required, touch — plus label, hint, autocomplete
  ui/text-field/               TextField extends the base: pInputText, type TextFieldType (text, email)
  ui/password-field/           PasswordField extends the base: pInputText + pInputPassword, masked by
                               default, a show/hide button once it has a value (DEF-FLD-03); optional
                               requirement lines (showRequirements, DEF-FLD-04), strength next to the
                               label (showStrength, DEF-FLD-05) and the match line of a confirm field
                               (showMatch, DEF-ACC-04)
  models/                      text-field-type, password-requirement, password-strength,
                               credential-error-kind enums; field-ids, password-line
  utils/                       build-field-ids, describe-field, list-error-messages,
                               list-password-requirements, list-password-lines, calculate-password-score,
                               find-password-strength
  config/credentials.config.ts   BKG-AUTH-002, BKG-AUTH-003, DEF-ACC-06 and the meter's scale
  validators/credentials.validator.ts   applyEmailRules, applyPasswordRules, applyPasswordMatchRules,
                                        applyNameRules
```

## Requires

nothing.

## Using the fields

```ts
protected readonly fieldType = TextFieldType;
protected readonly signInForm = form(this.model, path => {
  applyEmailRules(path.email, { required: text.emailRequired, invalid: text.emailInvalid });
  applyPasswordRules(path.password, { required: text.passwordRequired, invalid: text.passwordInvalid });
});

// registration: names and the confirm field too (DEF-ACC-04, DEF-ACC-06)
protected readonly registerForm = form(this.model, path => {
  applyNameRules(path.firstName, { required: text.firstNameRequired, invalid: text.nameInvalid });
  applyNameRules(path.lastName, { required: text.lastNameRequired, invalid: text.nameInvalid });
  applyEmailRules(path.email, { required: text.emailRequired, invalid: text.emailInvalid });
  applyPasswordRules(path.password, { required: text.passwordRequired, invalid: text.passwordInvalid });
  applyPasswordMatchRules(path.confirmPassword, path.password, { required: text.confirmRequired, invalid: text.confirmDiffers });
});
```

```html
<acme-text-field [formField]="signInForm.email" [type]="fieldType.Email" [label]="text.email" [hint]="text.emailHint" autocomplete="email" />
<acme-password-field [formField]="signInForm.password" [label]="text.password" autocomplete="current-password" />

<!-- registration: the password is set here -->
<acme-password-field [formField]="registerForm.password" [label]="text.password" autocomplete="new-password" [showRequirements]="true" [showStrength]="true" />
<acme-password-field [formField]="registerForm.confirmPassword" [label]="text.confirmPassword" autocomplete="new-password" [showMatch]="true" />
```

- Every e-mail and password field of every form is one of these fields with the domain's rules applied in the schema — sign-in included; no form writes its own `<input>`, label or error list for them.
- `autocomplete`: `email` for e-mail, `current-password` on sign-in, `new-password` where a password is set; the browser and password managers rely on it.
- The password stays masked until the user presses the toggle; the toggle appears once the field has a value, never submits (`type="button"`) and announces its state.
- `showRequirements` wherever a password is set (registration, reset, change, an admin's initial password); `showStrength` on registration; `showMatch` on every confirm field (skill `factory-defaults`, DEF-FLD-04, DEF-FLD-05, DEF-ACC-04).
- The lines are always there with a neutral dot, turn green once met and red once the field is left unmet; the strength (a coloured dot and a word) appears right of the label once the field has a value. No meter bar, no second list of the same errors: the field does not repeat under it, as messages, the requirements its lines show. Its error state is still the design's: once touched and unmet, the frame is in danger, `aria-invalid` is true and `aria-describedby` names what explains it, and a confirmation that differs shows its own text («Паролі не збігаються») under the field, as the approved mockup draws them.
- Names use `applyNameRules` (DEF-ACC-06), phones the pattern of DEF-ACC-10.
- A product whose forms ask for no name (the brief or the owner said so) deletes `applyNameRules`, `namePattern` and their spec cases in the task that scaffolds the template: an export only its spec uses is dead code (FE-CQ-15). A name with other limits (optional, up to 100) gets its own rule, not this one.
- A new kind of field (a number, a date, a select) extends `BaseTextControl` or the frame in `shared/ui/`, never a feature.

## After scaffolding

1. Translate the texts in `base-text-control.constants.ts` and `password-field.constants.ts` to the product's language (FE-TEXT-01).
2. The icons `eye`, `eye-slash`, `check` and `times` (a met / unmet requirement line: a shape, not only a colour, FE-UI-02) must be in the brand's icon set (`PRODUCT_CONFIG.brand.icons`); a missing one is a handback to the designer.
3. Server field errors are returned from `submit(...)` as errors of the field, so the field shows them like its own.

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
