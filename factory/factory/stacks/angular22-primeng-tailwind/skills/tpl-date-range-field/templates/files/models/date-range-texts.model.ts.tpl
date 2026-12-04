import { StayRange } from './stay-range.model';

/** Texts of a stay's date field, from the page's constants (FE-TEXT-01). */
export interface DateRangeTexts {
  readonly checkIn: string;
  readonly checkOut: string;
  /** Shown while a date is not chosen: "Оберіть дату". */
  readonly empty: string;
  /** The chosen stay: "12–15 грудня · 3 ночі". */
  readonly summary: (stay: StayRange, nights: number) => string;
  /** Shown in the calendar until both dates are chosen: "Оберіть заїзд і виїзд". */
  readonly pickBoth: string;
  /** The accessible name of the calendar panel: "Дати перебування". */
  readonly calendarLabel: string;
  readonly clear: string;
  readonly apply: string;
}
