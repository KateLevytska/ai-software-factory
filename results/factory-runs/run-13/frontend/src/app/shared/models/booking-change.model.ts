import type { StayRange } from './stay-range.model';

/** The dates and the guests of the second step, as its fields hold them. */
export interface StayFormModel {
  readonly stay: StayRange | null;
  readonly guests: number;
}

/** A hotel or a room picked: its id for the request and its name for the step that shows it. */
export interface ChoiceViewModel {
  readonly id: string;
  readonly name: string;
}

/** The booking as the form opens: every step's own value (BKG-LC-002: the form opens filled). */
export interface BookingChangeStart {
  readonly city: string | null;
  readonly stayForm: StayFormModel;
  readonly hotel: ChoiceViewModel | null;
  readonly room: ChoiceViewModel | null;
  readonly timeZone: string | undefined;
  /** «Бронювання в «Forest Lodge», 10 груд. – 13 груд.». */
  readonly lead: string;
  readonly canChange: boolean;
}

/** The values of a step as its source says them, to tell a changed earlier step from a read booking. */
export interface StepSource {
  readonly start: BookingChangeStart;
  readonly key: string;
}
