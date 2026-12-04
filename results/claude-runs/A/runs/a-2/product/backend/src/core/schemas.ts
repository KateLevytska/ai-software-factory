import { Type, type Static } from '@sinclair/typebox';
import { EMAIL_MAX_LENGTH, EMAIL_PATTERN } from './validation.ts';
import { PRODUCT_CONFIG } from './product.ts';

/** Shared TypeBox schemas of the API. */
export const Email = Type.String({ pattern: EMAIL_PATTERN, maxLength: EMAIL_MAX_LENGTH });
export const Password = Type.String({ minLength: 1, maxLength: 200 });
export const IsoDate = Type.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' });
export const Name = Type.String({ minLength: 1, maxLength: PRODUCT_CONFIG.fields.nameMax });
export const Phone = Type.String({ pattern: PRODUCT_CONFIG.fields.phonePattern });
export const Code = Type.String({ pattern: `^\\d{${PRODUCT_CONFIG.accounts.confirmationCodeDigits}}$` });
export const Guests = Type.Integer({ minimum: 1, maximum: PRODUCT_CONFIG.domain.stay.maxGuestsPerRoom });
export const IdParams = Type.Object({ id: Type.Integer({ minimum: 1 }) });
export type IdParams = Static<typeof IdParams>;
export const Page = Type.Integer({ minimum: 1, default: 1 });

export const ROLE = Type.Union([Type.Literal('customer'), Type.Literal('receptionist'), Type.Literal('admin')]);
export const BOOKING_STATUS = Type.Union([
  Type.Literal('pending'),
  Type.Literal('confirmed'),
  Type.Literal('call_requested'),
  Type.Literal('rejected'),
  Type.Literal('cancelled'),
]);
