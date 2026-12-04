---
name: fe-forms-signal
description: Shows how forms are built with Angular 22 Signal Forms on this stack - a typed model signal, form() with a schema of validators, [formField] bindings, server field errors and submission. Use whenever a task adds or changes a form or a form field.
---

# Forms with Signal Forms

Rules: FE-FORM-01 … FE-FORM-05.

Signal Forms are stable since Angular 22 and are the only forms API for new code (FE-FORM-04). API names below follow the Angular 22.0 release; if a less common function does not compile against the pinned version, report it instead of switching to reactive forms.

## Form in a component

```ts
import { Component, output, signal } from '@angular/core';
import { FormField, email, form, maxLength, required, submit } from '@angular/forms/signals';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { TextField } from '@shared/ui/text-field/text-field';
import { Button } from 'primeng/button';

interface ContactModel {
  name: string;
  email: string;
  message: string;
}

@Component({
  selector: 'acme-contact-form',
  imports: [FormField, TextField, Button],
  templateUrl: './contact-form.html',
})
export class ContactForm {
  readonly submitted = output<ContactModel>();

  protected readonly text = CONTACT_TEXT;
  protected readonly textFieldType = TextFieldType;
  protected readonly model = signal<ContactModel>({ name: '', email: '', message: '' });
  protected readonly contactForm = form(this.model, path => {
    required(path.name, { message: CONTACT_TEXT.nameRequired });
    required(path.email, { message: CONTACT_TEXT.emailRequired });
    email(path.email, { message: CONTACT_TEXT.emailInvalid });
    // A limit is a setting of its config file, never a constant in the component (FE-STRUCT-11).
    maxLength(path.message, PRODUCT_CONFIG.fields.longTextMaxLength, { message: CONTACT_TEXT.messageTooLong });
  });

  /** Signal Forms' `submit` marks every field touched, so an invalid form shows its errors; it emits only a valid model. */
  protected async submit(): Promise<void> {
    await submit(this.contactForm, async () => {
      this.submitted.emit(this.model());
      return undefined;
    });
  }
}
```

```html
<form class="flex flex-col gap-4" (submit)="$event.preventDefault(); submit()">
  <!-- shared fields (FE-FORM-03): the label, the placeholder and the errors once touched are theirs (DEF-DS-04) -->
  <acme-text-field [formField]="contactForm.name" [label]="text.nameLabel" />
  <acme-text-field [formField]="contactForm.email" [label]="text.emailLabel" [type]="textFieldType.Email" />
  <!-- message … -->
  <!-- enabled only while the form is valid (DEF-FLD-10) -->
  <p-button type="submit" [label]="text.send" [disabled]="contactForm().invalid()" />
</form>
```

## Checklist

- The model is a typed `signal<T>()`; the form is `form(model, schema)`; templates bind `[formField]` (FE-FORM-01).
- Validators live in the schema function. Reusable or cross-field rules (e.g. end date after start date) are exported functions in `validators/` with their own spec (FE-FORM-02).
- A presentational form emits the model through an `output`; the page performs the request.
- Every e-mail field, including login, uses the product's reusable regex format validator in the schema; `required` and `type="email"` alone are insufficient. Invalid values show field errors and send no request (FE-FORM-05). Preserve approved password constraints when adapting reference forms.
- Server `fieldErrors` (see `fe-error-handling`) are shown on the matching field (FE-FORM-05), through the one shared helper every form uses (written once in `shared/forms`, reused after); the form's component test answers a 422 for each field the API names and expects that field's error text.
- Fields are the product's shared fields (`text-field`, `password-field` from `tpl-shared-form-control`), never a hand-written `<input>` with its own label and error list; they implement the Signal Forms custom-control contract and never take the parent form as an input (FE-FORM-03).
- The main action is enabled only while the form is valid — `[disabled]` bound to the form's `invalid()` — and busy and disabled while its request runs; every field shows its error under it once touched, so the person sees why the action is off (DEF-FLD-10).
- Messages come from the feature's text constants, not inline strings (FE-TEXT-01).

## Don't

```ts
bookForm = this.fb.group({ location: [''], date: [''] });   // FE-FORM-01: reactive, untyped
const v = this.bookForm.get('capacity')?.value;              // FE-FORM-01: string path
<gt-input [parentForm]="form" formControlName="email" />      // FE-FORM-03
```
