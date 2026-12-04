import type { BookingStatus, DeskAction } from '@shared/api/generated/api-models';
import type { BadgeVariant } from '@shared/models/badge-variant.enum';
import type { SelectOption } from '@shared/models/select-option.model';
import type { StayRange } from '@shared/models/stay-range.model';
import type { DeskHotelOption } from './new-booking.model';

/** What the page's URL asks of the desk (UC-15): the same address always reads as the same list. */
export interface DeskCriteria {
  /** The period; none chosen means every booking (`domain.desk.defaultPeriod`). */
  readonly stay: StayRange | null;
  readonly hotelId: string | null;
  readonly roomId: string | null;
  readonly statuses: readonly BookingStatus[];
  /** Part of a guest's name or phone, trimmed; empty asks nothing. */
  readonly guest: string;
  /** Counted from 1. */
  readonly page: number;
  /** The booking of a notification; when set the list shows only it. */
  readonly bookingId: string | null;
}

/** The fields of the filter: a draft of the URL until «Знайти» is pressed. */
export interface DeskFilterModel {
  readonly stay: StayRange | null;
  readonly hotelId: string | null;
  readonly roomId: string | null;
  readonly statuses: string[];
  readonly guest: string;
}

/** The URL's values as they come, before they are read: text, or several texts for a repeated one. */
export type RawDeskQuery = Readonly<Record<string, string | readonly string[] | undefined>>;

/** One booking as its card says it (FE-DATA-03): words and counts, not the API's raw values. */
export interface DeskCardViewModel {
  readonly id: string;
  readonly hotelId: string;
  readonly stateText: string;
  readonly badge: BadgeVariant;
  readonly dates: string;
  readonly nights: string;
  readonly hotelName: string;
  readonly room: string;
  readonly guests: string;
  /** «Клієнт» or «Відвідувач», then the first and last name. */
  readonly guestKind: string;
  readonly guestName: string;
  readonly phone: string | null;
  /** The guest has an account, so a change of the booking is told to them (BKG-NTF-001); a visitor is told nothing. */
  readonly guestNotified: boolean;
  readonly actions: readonly DeskAction[];
}

/** A page of the desk's bookings as the list shows it. */
export interface DeskListViewModel {
  readonly items: readonly DeskCardViewModel[];
  readonly total: number;
  readonly pageCount: number;
}

/** A room the filter offers, with the hotel it belongs to (the room list follows the chosen hotel). */
export interface DeskRoomOption extends SelectOption {
  readonly hotelId: string;
}

/** The hotels the receptionist serves now, with their rooms as the filter offers them. */
export interface DeskHotelsViewModel {
  readonly hotelOptions: readonly DeskHotelOption[];
  readonly roomOptions: readonly DeskRoomOption[];
}

/** What the rooms of a change ask of the API: the stay and the guests (the hotel is the booking's own). */
export interface DeskRoomParams {
  readonly stay: StayRange;
  readonly guests: number;
}

/** A card's action chosen: the booking and what to do; the dialogs of the answers answer it (UC-16, UC-17). */
export interface DeskActionRequest {
  readonly bookingId: string;
  readonly action: DeskAction;
}

/** The actions of a card that end in a question and a request of their own: the answers to a booking (UC-16) and its cancellation (UC-17). */
export type AnswerAction =
  DeskAction.Confirm | DeskAction.RequestCall | DeskAction.Reject | DeskAction.Cancel;

/** The answer a question is about: the booking and what is asked of it. */
export interface AnswerQuestion {
  readonly bookingId: string;
  readonly action: AnswerAction;
}

/** The answers that ask in a confirmation; a rejection asks in its own dialog, for the reason. */
export type ConfirmationAction = Exclude<AnswerAction, DeskAction.Reject>;
