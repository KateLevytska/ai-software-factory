// The front desk (BKG-DESK-001): staff see and act on the bookings of their own hotels only; a
// change keeps the hotel and the state, a booking they make starts confirmed.
import { BookingStatus } from '../../core/booking.ts';
import { countNights } from '../../core/dates.ts';
import type { Deps } from '../../core/deps.ts';
import { FieldViolation, NotFound } from '../../core/errors.ts';
import type { RoomOffer } from '../../core/room-offer.ts';
import { RuleId } from '../../core/rule-id.ts';
import type { Principal } from '../../core/security.ts';
import { readOptionalStay, type Stay } from '../../core/stay.ts';
import type { StayInput } from '../../core/validation.ts';
import { findCustomerForBooking, listStaffHotelIds } from '../account/service.ts';
import {
  cancelBooking,
  changeBooking,
  createBooking,
  decideBooking,
  isChangeable,
  listChangeRooms,
  listStaffBookings,
  readBookingRecord,
  type BookingActor,
  type BookingRow,
  type Decision,
} from '../bookings/service.ts';
import { listFreeRoomOffers } from '../catalog/service.ts';
import { listRooms } from './repository.ts';
import {
  GuestKind,
  type DeskBooking,
  type DeskBookingInput,
  type DeskBookingPage,
  type DeskGuest,
  type DeskRoom,
  type DeskQuery,
  type DeskRooms,
  type DeskRoomOptionsQuery,
  type DeskStayQuery,
} from './schemas.ts';

const TEXTS = {
  notYourHotel: 'There is no such hotel among yours.',
  oneGuest: 'Book for a customer by e-mail or for a visitor, one of them.',
  order: 'The end of the period must be after its start.',
} as const;

/** The member of staff with their hotels, read on every request (BKG-AUTH-001). */
async function readStaff(deps: Deps, principal: Principal): Promise<Required<BookingActor>> {
  return { id: principal.id, hotelIds: await listStaffHotelIds(deps, principal.id) };
}

/** One of the staff's hotels, or all of them; another's is not found (BKG-DESK-001). */
function pickHotels(staff: Required<BookingActor>, hotelId?: string): readonly string[] {
  if (!hotelId) return staff.hotelIds;
  if (!staff.hotelIds.includes(hotelId)) throw new NotFound(TEXTS.notYourHotel, RuleId.BkgDesk001);
  return [hotelId];
}

function toDeskGuest(booking: BookingRow): DeskGuest {
  const visitor = booking.owner_id === null;
  return {
    kind: visitor ? GuestKind.Visitor : GuestKind.Customer,
    firstName: visitor ? booking.visitor_first_name : booking.owner_first_name,
    lastName: visitor ? booking.visitor_last_name : booking.owner_last_name,
    phone: visitor ? booking.visitor_phone : booking.owner_phone,
  };
}

function toDeskBooking(deps: Deps, booking: BookingRow): DeskBooking {
  return {
    id: booking.id,
    hotelId: booking.hotel_id,
    hotelName: booking.hotel_name,
    roomId: booking.room_id,
    roomName: booking.room_name,
    roomCategory: booking.room_category,
    checkIn: booking.check_in,
    checkOut: booking.check_out,
    nights: countNights(booking.check_in, booking.check_out),
    guests: booking.guests,
    status: booking.derived_status,
    reason: booking.reason,
    guest: toDeskGuest(booking),
    createdAt: booking.created_at.toISOString(),
    canChange: isChangeable(booking, deps.clock.getNow()),
  };
}

/** The period of the filter: both ends or neither (`domain.desk.defaultPeriod`: none). */
function readPeriod(query: DeskQuery): Stay | undefined {
  const period = readOptionalStay(query);
  if (period && period.checkOut <= period.checkIn)
    throw new FieldViolation('checkOut', TEXTS.order);
  return period;
}

export async function listDesk(
  deps: Deps,
  principal: Principal,
  query: DeskQuery
): Promise<DeskBookingPage> {
  const staff = await readStaff(deps, principal);
  const { rows, total } = await listStaffBookings(deps, {
    hotelIds: pickHotels(staff, query.hotelId),
    period: readPeriod(query),
    roomId: query.roomId,
    statuses: query.status,
    query: query.query?.trim(),
    page: query.page,
    size: query.size,
  });
  return {
    items: rows.map(row => toDeskBooking(deps, row)),
    total,
    page: query.page,
    size: query.size,
  };
}

export async function readDeskBooking(
  deps: Deps,
  principal: Principal,
  id: string
): Promise<DeskBooking> {
  const staff = await readStaff(deps, principal);
  return toDeskBooking(deps, await readBookingRecord(deps, staff, id));
}

/** A booking for a customer found by e-mail or for a visitor; it starts confirmed (BKG-DESK-001). */
export async function createDeskBooking(
  deps: Deps,
  principal: Principal,
  input: DeskBookingInput
): Promise<DeskBooking> {
  const { customerEmail, visitor, ...stay } = input;
  if (Boolean(customerEmail) === Boolean(visitor))
    throw new FieldViolation('customerEmail', TEXTS.oneGuest);
  const staff = await readStaff(deps, principal);
  const owner = customerEmail
    ? await findCustomerForBooking(deps, customerEmail, 'customerEmail')
    : undefined;
  const id = await createBooking(deps, {
    actor: staff,
    input: stay,
    status: BookingStatus.Confirmed,
    ownerId: owner?.id,
    visitor,
  });
  return toDeskBooking(deps, await readBookingRecord(deps, staff, id));
}

/** Confirm, ask to call or reject with a reason (BKG-LC-001). */
export async function decideDeskBooking(
  deps: Deps,
  request: { principal: Principal; id: string; decision: Decision; reason?: string }
): Promise<DeskBooking> {
  const staff = await readStaff(deps, request.principal);
  await decideBooking(deps, { actor: staff, ...request });
  return toDeskBooking(deps, await readBookingRecord(deps, staff, request.id));
}

/** The owner's change rules, the hotel fixed and the state kept (BKG-LC-002, BKG-DESK-001). */
export async function changeDeskBooking(
  deps: Deps,
  request: { principal: Principal; id: string; input: StayInput }
): Promise<DeskBooking> {
  const staff = await readStaff(deps, request.principal);
  await changeBooking(deps, { actor: staff, id: request.id, input: request.input });
  return toDeskBooking(deps, await readBookingRecord(deps, staff, request.id));
}

export async function cancelDeskBooking(
  deps: Deps,
  principal: Principal,
  id: string
): Promise<DeskBooking> {
  const staff = await readStaff(deps, principal);
  await cancelBooking(deps, { actor: staff, id });
  return toDeskBooking(deps, await readBookingRecord(deps, staff, id));
}

/** The rooms of the staff's hotels (or of one of them), for the filter and the forms. */
export async function listDeskRooms(
  deps: Deps,
  principal: Principal,
  hotelId?: string
): Promise<DeskRooms> {
  const staff = await readStaff(deps, principal);
  const rooms: DeskRoom[] = await listRooms(deps.db, pickHotels(staff, hotelId));
  return { items: rooms };
}

/** Free rooms of one of the staff's hotels for a new booking. */
export async function listDeskRoomOffers(
  deps: Deps,
  principal: Principal,
  query: DeskRoomOptionsQuery
): Promise<RoomOffer[]> {
  const staff = await readStaff(deps, principal);
  const [hotelId = ''] = pickHotels(staff, query.hotelId);
  const stay = { checkIn: query.checkIn, checkOut: query.checkOut };
  return listFreeRoomOffers(deps, { hotelId, stay, guests: query.guests });
}

/** Free rooms of the booking's own hotel for its change, its own nights free (BKG-LC-002). */
export async function listDeskChangeRooms(
  deps: Deps,
  request: { principal: Principal; id: string; query: DeskStayQuery }
): Promise<RoomOffer[]> {
  const staff = await readStaff(deps, request.principal);
  const booking = await readBookingRecord(deps, staff, request.id);
  return listChangeRooms(deps, {
    actor: staff,
    id: request.id,
    query: { ...request.query, hotelId: booking.hotel_id },
  });
}
