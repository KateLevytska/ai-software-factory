// UC-22: the admin's reports (BKG-RPT-001). A report only reads: the counts come from the booking
// events (who acted) and the bookings and reviews (what the hotels did), the period is read in each
// hotel's zone (BKG-INV-004), and money is summed in `numeric`, never in floats.
import type { Executor } from '../../core/db.ts';
import type { Deps } from '../../core/deps.ts';
import { buildFieldViolation } from '../../core/errors.ts';
import { readLiveHotel } from '../../core/hotel-rows.ts';
import { buildMoney } from '../../core/money.ts';
import { RuleId } from '../../core/rule-id.ts';
import {
  countActionsByReceptionist,
  countBookingsCreated,
  listReceptionists,
  listReportHotels,
  listReportZones,
  sumNightsAndRevenue,
  summarizeReviews,
  type ActionCounts,
  type ReportPeriod,
} from './repository.ts';
import type { HotelsReport, ReportQuery, StaffReport } from './schemas.ts';

const ENDS_IN_THE_FUTURE = 'A report cannot end after today.';
const ENDS_BEFORE_IT_STARTS = 'A report cannot end before it starts.';
const NO_ACTIONS: ActionCounts = { confirmed: 0, rejected: 0, callsRequested: 0, created: 0 };
const NO_MONEY = '0';

/** The zones whose "today" bounds the period: the hotel's own, or those of every hotel that is not deleted. */
async function readZones(db: Executor, hotelId: string | undefined): Promise<string[]> {
  if (hotelId !== undefined) return [(await readLiveHotel(db, hotelId)).time_zone];
  return listReportZones(db);
}

/**
 * The period of a request, checked: an unknown hotel is a 404, a period that ends before it starts or
 * after today (the earliest "today" of the zones: no hotel is asked about its future) a 422 at `to`.
 */
async function readPeriod(deps: Deps, query: ReportQuery): Promise<ReportPeriod> {
  const zones = await readZones(deps.db, query.hotelId);
  const todays = zones.length
    ? zones.map(zone => deps.clock.today(zone))
    : [deps.clock.today('UTC')];
  const today = todays.reduce((earliest, day) => (day < earliest ? day : earliest));
  if (query.to > today) throw buildFieldViolation('to', ENDS_IN_THE_FUTURE, RuleId.BkgRpt001);
  if (query.to < query.from)
    throw buildFieldViolation('to', ENDS_BEFORE_IT_STARTS, RuleId.BkgRpt001);
  return { from: query.from, to: query.to, hotelId: query.hotelId };
}

/** Per receptionist, the bookings they confirmed, rejected, asked a call for and created in the period (AC-1). */
export async function buildStaffReport(deps: Deps, query: ReportQuery): Promise<StaffReport> {
  const period = await readPeriod(deps, query);
  const actions = await countActionsByReceptionist(deps.db, period);
  const receptionists = await listReceptionists(deps.db, period.hotelId, [...actions.keys()]);
  const items = receptionists.map(receptionist => ({
    receptionistId: receptionist.id,
    firstName: receptionist.first_name,
    lastName: receptionist.last_name,
    email: receptionist.email,
    ...(actions.get(receptionist.id) ?? NO_ACTIONS),
  }));
  return { items, empty: actions.size === 0 };
}

/** Per hotel, the bookings made, the nights and revenue inside the period and the mean rating of its reviews (AC-2, AC-3). */
export async function buildHotelsReport(deps: Deps, query: ReportQuery): Promise<HotelsReport> {
  const period = await readPeriod(deps, query);
  const [created, nights, reviews] = await Promise.all([
    countBookingsCreated(deps.db, period),
    sumNightsAndRevenue(deps.db, period),
    summarizeReviews(deps.db, period),
  ]);
  const busyHotelIds = new Set([...created.keys(), ...nights.keys(), ...reviews.keys()]);
  const hotels = await listReportHotels(deps.db, period.hotelId, [...busyHotelIds]);
  const items = hotels.map(hotel => ({
    hotelId: hotel.id,
    name: hotel.name,
    bookingsCreated: created.get(hotel.id) ?? 0,
    nights: nights.get(hotel.id)?.nights ?? 0,
    revenue: buildMoney(nights.get(hotel.id)?.revenue ?? NO_MONEY),
    meanRating: reviews.get(hotel.id)?.meanRating ?? null,
  }));
  return { items, empty: busyHotelIds.size === 0 };
}
