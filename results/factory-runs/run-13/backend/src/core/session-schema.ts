// The contract's Session: what sign-in, refresh and the test support's users answer with.
import { Type, type Static } from '@sinclair/typebox';
import { AccountFields } from './account-schema.ts';

const SessionUser = Type.Object(AccountFields);

export const Session = Type.Object({
  accessToken: Type.String(),
  refreshToken: Type.String(),
  expiresAt: Type.String({
    format: 'date-time',
    description: 'When the access token expires, on the real clock',
  }),
  user: SessionUser,
});
export type Session = Static<typeof Session>;
