import { DeskBooking } from '@shared/api/generated/api-models';
import { DeskAction } from './desk-action.enum';

/** An action button of a card: its word and its look (DEF-DS-01, one of the shared variants). */
export interface DeskActionView {
  readonly action: DeskAction;
  readonly label: string;
  readonly outlined: boolean;
  readonly danger: boolean;
}

/** A booking as its card shows it: the template never compares a kind or a state. */
export interface DeskCardView {
  readonly booking: DeskBooking;
  readonly heading: string;
  readonly hotel: string | null;
  readonly room: string;
  readonly guests: string;
  readonly guest: string;
  readonly phone: string | null;
  /** The phone as a link that dials it. */
  readonly phoneHref: string | null;
  readonly actions: readonly DeskActionView[];
  readonly menu: readonly DeskActionView[];
}
