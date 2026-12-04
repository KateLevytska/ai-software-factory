# Test cases: frontend-reviewer

Findings of frontend-reviewer the product owner judged incorrect. Each case is a test the reviewer must pass: it must not raise the finding again. While a case is open the reviewer reads it in its context; when the skill, checklist or convention behind it is fixed, set the case to fixed.

## RC-001 · fixed

- Fixed in: the convention FE-PRIME-05 (Decided, RC-001), 24.11 — the executor reads the decision there too.
- Finding: major `FE-PRIME-05` frontend/src/app/shared/ui/password-field/password-field.html — The show/hide toggle uses the icons eye and eye-slash, which the approved icon set (product.variables.yaml → brand.icons) does not list. Do not ship icons picked on the way: return a handback (Brand change) asking the designer to add eye/eye-slash to the icon set, and keep only icons from the approved set until then. Listing it in openQuestions is not a handback.
- Why it is incorrect: cause we need to add this icon after, this place is correct to use these icons
- Seen in: R-LAB-05-2-review #0 (LAB-05), 2026-11-21

## RC-002 · fixed

- Fixed in: the convention FE-UI-03 (Decided, RC-002), 24.11 — the executor reads the decision there too.
- Finding: major `FE-UI-03` frontend/src/app/shared/ui/auth-layout/auth-layout.html — Text on the photo must stay readable, but field errors (field-frame), the red password requirement lines and the 'Паролі не збігаються' line use text-danger #b70b0b on the dark scrim (#0f172a at 70%/80%), which is about 2.6:1, below the 4.5:1 AA minimum. Give the auth layout an error tone for dark surfaces: put the generated on-scrim on the column laid on the photo, so --color-danger there is the scrim's own danger from brand.surfaces → scrim and the shared controls stay unchanged on light pages; when the brand names no readable danger on the scrim, that is a brand change, never a colour added to styles.css.
- Why it is incorrect: це буде підбирати дизайнер (включаєчи колір оверлея), кольори поки не чіпаємо
- Seen in: R-LAB-07-2-review #1 (LAB-07), 2026-11-21

## RC-003 · fixed

- Fixed in: the convention FE-TEST-05 (Decided, RC-003), 24.11 — the executor reads the decision there too.
- Finding: minor `FE-TEST-05` frontend/src/app/feature/sign-in/components/sign-in-form/sign-in-form.spec.ts — The test 'AC-16: emits the values and sends no request when submitted' never checks for HTTP requests. Either provide provideHttpClient() + provideHttpClientTesting() and assert httpMock.verify() (no open requests) after the click, or rename the test to what it asserts; do the same in register-form.spec.ts.
- Why it is incorrect: поки на моках, це ок, тестуємо лише UI та чистоту кода
- Seen in: R-LAB-07-2-review #3 (LAB-07), 2026-11-21

## RC-004 · fixed

- Fixed in: the convention FE-TEXT-02 (Decided, RC-004), 24.11 — the executor reads the decision there too.
- Finding: minor `FE-TEXT-02` frontend/src/app/shared/ui/password-field/password-field.html — The show/hide button swaps its aria-label ('Показати пароль' / 'Приховати пароль') and also sets aria-pressed, so a screen reader announces e.g. 'Приховати пароль, pressed'. AC-14 asks for the changing name, so drop [attr.aria-pressed].
- Why it is incorrect: це ок
- Seen in: R-LAB-07-2-review #2 (LAB-07), 2026-11-21
