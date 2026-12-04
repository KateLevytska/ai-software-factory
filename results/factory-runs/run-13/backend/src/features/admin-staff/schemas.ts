import { Type, type Static } from '@sinclair/typebox';
import { StaffNameFields } from '../../core/account-schema.ts';
import { UserStatus } from '../../core/db-schema.ts';
import { EmailField, ShortTextField } from '../../core/formats.ts';
import { IdText } from '../../core/ids.ts';
import { PageFields, PageOf } from '../../core/page.ts';
import { Role } from '../../core/security.ts';

/** A bound on a request's list (BE-ERR-02): an invitation naming more hotels than this has made a mistake. */
const MAX_HOTEL_IDS = 100;
/** A bound on the accounts one request changes (BE-ERR-02): all of them are locked in one transaction. */
const MAX_STAFF_IDS = 100;
/** The contract's `size` of the staff list: at most 50. */
const LIST_SIZE_LIMIT = 50;
/** Statuses a list may be filtered by: each one once. */
const MAX_STATUS_FILTERS = Object.values(UserStatus).length;

/** The roles of the staff (the contract's StaffRole): a customer is no member of it. */
const StaffRole = Type.Unsafe<Role.Receptionist | Role.Admin>({
  type: 'string',
  enum: [Role.Receptionist, Role.Admin],
});

/** The contract's StaffSort: a column and a direction, `name,asc` by default. */
export enum StaffSort {
  NameAsc = 'name,asc',
  NameDesc = 'name,desc',
  EmailAsc = 'email,asc',
  EmailDesc = 'email,desc',
  RoleAsc = 'role,asc',
  RoleDesc = 'role,desc',
  HotelAsc = 'hotel,asc',
  HotelDesc = 'hotel,desc',
  CreatedAtAsc = 'createdAt,asc',
  CreatedAtDesc = 'createdAt,desc',
  StatusAsc = 'status,asc',
  StatusDesc = 'status,desc',
  LastSignInAtAsc = 'lastSignInAt,asc',
  LastSignInAtDesc = 'lastSignInAt,desc',
}

/** The contract's StaffInvite: who is invited and, of a receptionist, the hotels they serve. */
export const StaffInvite = Type.Object(
  {
    email: EmailField,
    role: StaffRole,
    hotelIds: Type.Optional(Type.Array(IdText, { uniqueItems: true, maxItems: MAX_HOTEL_IDS })),
  },
  { additionalProperties: false }
);
export type StaffInvite = Static<typeof StaffInvite>;

export const StaffListQuery = Type.Object(
  {
    archived: Type.Optional(Type.Boolean({ description: 'true - the archive; false by default' })),
    query: Type.Optional(
      Type.String({
        maxLength: ShortTextField.maxLength,
        description: 'Part of the name, e-mail or hotel',
      })
    ),
    status: Type.Optional(
      Type.Array(Type.Enum(UserStatus), { maxItems: MAX_STATUS_FILTERS, uniqueItems: true })
    ),
    sort: Type.Optional(Type.Enum(StaffSort)),
    ...PageFields,
    // No default of its own: a list without `size` is `domain.pages.staff` long (the contract).
    size: Type.Optional(Type.Integer({ minimum: 1, maximum: LIST_SIZE_LIMIT })),
  },
  { additionalProperties: false }
);
export type StaffListQuery = Static<typeof StaffListQuery>;

const StaffHotel = Type.Object({ id: Type.String(), name: Type.String() });

export const StaffMember = Type.Object({
  id: Type.String(),
  ...StaffNameFields,
  role: StaffRole,
  hotels: Type.Array(StaffHotel),
  createdAt: Type.String({ format: 'date-time' }),
  status: Type.Enum(UserStatus),
  lastSignInAt: Type.Union([Type.String({ format: 'date-time' }), Type.Null()]),
});
export type StaffMember = Static<typeof StaffMember>;

export const StaffPage = PageOf(StaffMember);

/** The contract's StaffIds: the accounts a block, an unblock or an archive acts on, at least one. */
export const StaffIds = Type.Object(
  { ids: Type.Array(IdText, { minItems: 1, uniqueItems: true, maxItems: MAX_STAFF_IDS }) },
  { additionalProperties: false }
);
export type StaffIds = Static<typeof StaffIds>;

export const StaffList = Type.Object({ items: Type.Array(StaffMember) });
export type StaffList = Static<typeof StaffList>;
