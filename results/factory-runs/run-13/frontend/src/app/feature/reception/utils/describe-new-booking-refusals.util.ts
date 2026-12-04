import type { DeskBookingCreate } from '@shared/api/generated/api-models';
import { findServerRefusal } from '@shared/validators/find-server-refusal.util';
import {
  NEW_BOOKING_EMAIL_PARAM,
  NEW_BOOKING_REFUSAL_KINDS,
  NEW_BOOKING_TEXT,
} from '../models/new-booking.constants';
import { NewBookingRefusalField } from '../models/new-booking-refusal-field.enum';
import type { NewBookingRefusals } from '../models/new-booking.model';

const EMAIL_UNKNOWN_KIND = 'customer-unknown';
const VISITOR_FIELDS = Object.keys(
  NEW_BOOKING_REFUSAL_KINDS
) as readonly (keyof typeof NEW_BOOKING_REFUSAL_KINDS)[];

/**
 * The fields the server refused (FE-ERR-03), each with the value that was sent and the app's own words:
 * an e-mail without a customer's account says so with that e-mail, a visitor's name or phone the
 * format of the product. Only a field the error names and that was sent is in the answer.
 */
export function describeNewBookingRefusals(
  fieldErrors: Readonly<Record<string, string>>,
  sent: DeskBookingCreate | null
): NewBookingRefusals {
  if (sent === null) return {};
  const refusals: NewBookingRefusals = {};
  if (NEW_BOOKING_EMAIL_PARAM in fieldErrors && sent.email !== undefined) {
    refusals[NewBookingRefusalField.Email] = {
      sentValue: sent.email,
      error: { kind: EMAIL_UNKNOWN_KIND, message: NEW_BOOKING_TEXT.customerUnknown(sent.email) },
    };
  }
  for (const field of VISITOR_FIELDS) {
    const { param, kind } = NEW_BOOKING_REFUSAL_KINDS[field];
    const refusal = param in fieldErrors ? findServerRefusal(sent.visitor?.[field], kind) : null;
    if (refusal !== null) refusals[field] = refusal;
  }
  return refusals;
}
