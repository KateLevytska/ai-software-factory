import { Type, type Static } from '@sinclair/typebox';
import { StaffNameFields } from '../../core/account-schema.ts';
import { IdText } from '../../core/ids.ts';
import { Money } from '../../core/money.ts';
import { StayDateField } from '../../core/stay.ts';

/** The contract's ReportFrom, ReportTo and ReportHotel: the period (both days inclusive) and, optionally, one hotel. */
export const ReportQuery = Type.Object(
  {
    from: StayDateField,
    to: StayDateField,
    hotelId: Type.Optional(IdText),
  },
  { additionalProperties: false }
);
export type ReportQuery = Static<typeof ReportQuery>;

const Count = Type.Integer({ minimum: 0 });

const StaffReportRow = Type.Object({
  receptionistId: Type.String(),
  ...StaffNameFields,
  confirmed: Count,
  rejected: Count,
  callsRequested: Count,
  created: Count,
});
export type StaffReportRow = Static<typeof StaffReportRow>;

export const StaffReport = Type.Object({
  items: Type.Array(StaffReportRow),
  empty: Type.Boolean({
    description: 'No booking and no action in the period, whatever rows of zeros there are',
  }),
});
export type StaffReport = Static<typeof StaffReport>;

const HotelsReportRow = Type.Object({
  hotelId: Type.String(),
  name: Type.String(),
  bookingsCreated: Count,
  nights: Count,
  revenue: Money,
  meanRating: Type.Union([Type.Number(), Type.Null()], {
    description: 'One decimal; null without a rating in the period',
  }),
});
export type HotelsReportRow = Static<typeof HotelsReportRow>;

export const HotelsReport = Type.Object({
  items: Type.Array(HotelsReportRow),
  empty: Type.Boolean({
    description: 'No booking, night or review in the period, whatever rows of zeros there are',
  }),
});
export type HotelsReport = Static<typeof HotelsReport>;
