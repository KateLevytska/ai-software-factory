import { applyWhen, type SchemaPathTree } from '@angular/forms/signals';
import { GuestKind } from '@shared/api/generated/api-models';
import { validateEmail } from '@shared/validators/email.validator';
import { PersonNameField } from '@shared/validators/person-name-field.enum';
import { validatePersonName } from '@shared/validators/person-name.validator';
import { validatePhone } from '@shared/validators/phone.validator';
import { validateServerRefusal } from '@shared/validators/validate-server-refusal.validator';
import type { NewBookingFormModel, NewBookingRefusals } from '../models/new-booking.model';

/**
 * The rules of whom a new booking is for (BKG-DESK-001): a visitor's first name, last name and phone
 * (DEF-ACC-06, DEF-ACC-10) or a customer's e-mail (BKG-AUTH-002), only the pair the kind chosen needs;
 * and the server's refusal of each of them for as long as the field holds the value that was sent.
 */
export function applyGuestRules(
  path: SchemaPathTree<NewBookingFormModel>,
  refusals: () => NewBookingRefusals
): void {
  applyWhen(
    path,
    ({ value }) => value().kind === GuestKind.Visitor,
    visitor => {
      validatePersonName(visitor.firstName, PersonNameField.First);
      validatePersonName(visitor.lastName, PersonNameField.Last);
      validatePhone(visitor.phone, true);
      validateServerRefusal(visitor.firstName, () => refusals().firstName ?? null);
      validateServerRefusal(visitor.lastName, () => refusals().lastName ?? null);
      validateServerRefusal(visitor.phone, () => refusals().phone ?? null);
    }
  );
  applyWhen(
    path,
    ({ value }) => value().kind === GuestKind.Customer,
    customer => {
      validateEmail(customer.email);
      validateServerRefusal(customer.email, () => refusals().email ?? null);
    }
  );
}
