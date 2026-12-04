import { Type, type Static } from '@sinclair/typebox';

export const GuestTokenRequest = Type.Object(
  { name: Type.String({ minLength: 1, maxLength: 100 }) },
  { additionalProperties: false }
);
export type GuestTokenRequest = Static<typeof GuestTokenRequest>;

export const GuestToken = Type.Object({ customerId: Type.String(), token: Type.String() });
export type GuestToken = Static<typeof GuestToken>;
