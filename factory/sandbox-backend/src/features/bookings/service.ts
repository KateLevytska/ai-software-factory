// Booking a room for a stay (scenario S-02). The overlap rule BKG-INV-001 is
// guaranteed by the exclusion constraint ex_bookings_room_stay (migration 0002),
// not by a check here: two parallel requests cannot both pass it (BE-DATA-04).
import { BookingStatus } from '../../core/db-schema.ts';
import type { Deps } from '../../core/deps.ts';
import { Conflict, RuleViolation } from '../../core/errors.ts';
import type { Principal } from '../../core/security.ts';
import { checkStay, countNightsBetween } from '../../core/stays.ts';
import { getRoom, readStayLimits } from '../rooms/service.ts';
import { insertBooking, type BookingRow } from './repository.ts';
import type { Booking, BookingRequest } from './schemas.ts';
import { RuleId } from '../../core/rule-id.ts';

/** Named constraints that guard domain rules (BE-MIG-03) → the domain error they mean (BE-ERR-04). */
const CONSTRAINTS: Readonly<Record<string, { rule: RuleId; message: string }>> = {
  ex_bookings_room_stay: {
    rule: RuleId.BkgInv001,
    message: 'The room is already booked for these dates.',
  },
};

/** PostgreSQL's codes of the violations a named constraint raises (BE-ERR-04). */
enum ConstraintViolation {
  Exclusion = '23P01',
  Unique = '23505',
  Check = '23514',
}

/** Translates a violation of a known constraint into its rule's error; anything else is rethrown as is. */
function translateConstraint(error: unknown): unknown {
  const pg = error as { code?: unknown; constraint?: unknown };
  const known = typeof pg.constraint === 'string' ? CONSTRAINTS[pg.constraint] : undefined;
  if (!known || typeof pg.code !== 'string') return error;
  const violated = Object.values<string>(ConstraintViolation).includes(pg.code);
  if (!violated) return error;
  return pg.code === String(ConstraintViolation.Check)
    ? new RuleViolation(known.message, known.rule)
    : new Conflict(known.message, known.rule);
}

/** Money has two decimal places: amounts are counted in cents (BE-DATA-06). */
const CENTS_PER_UNIT = 100n;
const CENT_DIGITS = 2;

/** price × nights in cents, without binary floating point (BE-DATA-06). */
function computeTotal(pricePerNight: string, nights: number): string {
  const [whole = '0', fraction = ''] = pricePerNight.split('.');
  const fractionCents = BigInt(fraction.padEnd(CENT_DIGITS, '0').slice(0, CENT_DIGITS));
  const cents = (BigInt(whole) * CENTS_PER_UNIT + fractionCents) * BigInt(nights);
  const centsText = (cents % CENTS_PER_UNIT).toString().padStart(CENT_DIGITS, '0');
  return `${cents / CENTS_PER_UNIT}.${centsText}`;
}

const toBooking = (row: BookingRow, currency: string): Booking => ({
  id: row.id,
  roomId: row.room_id,
  checkIn: row.check_in,
  checkOut: row.check_out,
  guests: row.guests,
  status: row.status,
  total: row.total,
  currency,
});

export async function book(
  deps: Deps,
  principal: Principal,
  input: BookingRequest
): Promise<Booking> {
  const room = await getRoom(deps, input.roomId);
  if (input.guests > room.capacity)
    throw new RuleViolation(`This room takes up to ${room.capacity} guests.`, RuleId.BkgInv002);
  checkStay(input.checkIn, input.checkOut, readStayLimits(deps));

  try {
    const row = await deps.db.transaction().execute(trx =>
      insertBooking(trx, {
        room_id: room.id,
        owner_id: principal.id,
        check_in: input.checkIn,
        check_out: input.checkOut,
        guests: input.guests,
        status: BookingStatus.Confirmed, // hotel product: instant confirmation (BKG-LC-001, domain mapping)
        total: computeTotal(room.pricePerNight, countNightsBetween(input.checkIn, input.checkOut)),
      })
    );
    return toBooking(row, deps.config.currency);
  } catch (error) {
    throw translateConstraint(error);
  }
}
