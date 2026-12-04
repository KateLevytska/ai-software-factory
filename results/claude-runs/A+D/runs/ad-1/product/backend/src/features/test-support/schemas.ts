// Test support (only with ENABLE_TEST_SUPPORT=1, never in production): the clock, the e-mails the
// stub sent, users of any role, the outbox on demand and the removal of test data (QA-DATA-07).
import { Type, type Static } from '@sinclair/typebox';
import { Role } from '../../core/security.ts';
import { Email, Password, PersonName, Phone, Uuid } from '../../core/validation.ts';

export const ClockInput = Type.Object({ now: Type.String({ format: 'date-time' }) });
export type ClockInput = Static<typeof ClockInput>;

export const MailsQuery = Type.Object({ to: Email }, { additionalProperties: false });
export type MailsQuery = Static<typeof MailsQuery>;

export const Mails = Type.Object({
  items: Type.Array(
    Type.Object({
      to: Type.String(),
      subject: Type.String(),
      text: Type.String(),
      sentAt: Type.String({ format: 'date-time' }),
    })
  ),
});

export const TestUserInput = Type.Object({
  email: Email,
  password: Password,
  role: Type.Enum(Role),
  firstName: Type.Optional(PersonName),
  lastName: Type.Optional(PersonName),
  phone: Type.Optional(Phone),
  hotelId: Type.Optional(Uuid),
});
export type TestUserInput = Static<typeof TestUserInput>;

export const TestUser = Type.Object({
  id: Type.String(),
  email: Type.String(),
  role: Type.Enum(Role),
});

export const Processed = Type.Object({ processed: Type.Integer() });

export const CleanupInput = Type.Object({
  userIds: Type.Optional(Type.Array(Uuid)),
  hotelIds: Type.Optional(Type.Array(Uuid)),
});
export type CleanupInput = Static<typeof CleanupInput>;

export const Swept = Type.Object({ users: Type.Integer(), hotels: Type.Integer() });
