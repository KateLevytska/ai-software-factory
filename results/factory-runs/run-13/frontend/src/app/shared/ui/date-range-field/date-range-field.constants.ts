import { COMMON_TEXT } from '../../models/common-text.constants';
import { DatePanelPlacement } from '../../models/date-panel-placement.enum';
import {
  FIELD_CONTROL_STATES,
  FIELD_FRAME_PARTS,
} from '../base-text-control/base-text-control.constants';

/** Texts of a stay's date field (FE-TEXT-01), in the language of `identity.locale`; the field's own words come from its screen. */
export const DATE_RANGE_TEXT = {
  placeholder: 'Заїзд — виїзд',
  calendarLabel: 'Дати перебування',
  pickBoth: 'Оберіть заїзд і виїзд',
  pickPeriod: 'Оберіть початок і кінець періоду',
  clear: COMMON_TEXT.clear,
  apply: COMMON_TEXT.apply,
  /** The summary of the chosen stay: «3 ночі · 10 груд. – 13 груд.». */
  summary: (nights: string, range: string) => `${nights} · ${range}`,
  /** The two ends of a shown range. */
  range: (checkIn: string, checkOut: string) => `${checkIn} – ${checkOut}`,
} as const;

const INPUT =
  'h-control w-full rounded-control border bg-canvas pr-12 pl-3 text-body on-canvas text-text';
const DAY_STATES =
  '[&_td>span]:grid [&_td>span]:h-11 [&_td>span]:w-full [&_td>span]:cursor-pointer [&_td>span]:place-items-center [&_td>span]:hover:bg-primary/10 [&_td>span]:aria-disabled:cursor-not-allowed [&_td>span]:aria-disabled:line-through [&_td>span]:aria-disabled:opacity-50 [&_td>span]:aria-disabled:hover:bg-transparent [&_td>span]:aria-selected:bg-primary [&_td>span]:aria-selected:text-text-inverse [&_td>span]:data-[in-range]:bg-info-soft';
const MONTH_BUTTON =
  'grid size-control place-items-center rounded-control hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-focus active:bg-primary/20';
const PANEL =
  'mt-1 flex w-full flex-col gap-3 border border-border bg-canvas p-3 on-canvas shadow-lg';

/** The classes of the parts of `ht-date-range-field`, as its template draws them (FE-UI-05). */
export const DATE_RANGE_PARTS = {
  hint: FIELD_FRAME_PARTS.hint,
  error: FIELD_FRAME_PARTS.error,
  frame: FIELD_FRAME_PARTS.root,
  root: 'relative flex',
  input: {
    closed: `${INPUT} border-border ${FIELD_CONTROL_STATES}`,
    open: `${INPUT} border-focus outline-2 outline-offset-2 outline-focus`,
  },
  inputIconContainer:
    'pointer-events-none absolute top-0 right-0 grid size-control place-items-center on-canvas text-text',
  /** The panel, and where it lies: over the page from lg, or in the flow of a dialog. */
  panel: {
    [DatePanelPlacement.Overlay]: `${PANEL} lg:absolute lg:top-full lg:left-0 lg:z-30`,
    [DatePanelPlacement.InFlow]: PANEL,
  },
  summary: 'text-body text-text',
  buttonbar: 'flex gap-2',
  buttonbarButton: 'flex-1',
} as const;

/**
 * The parts of the library's calendar, with the classes of the template's element of the same `data-pt`.
 * The library finds the buttons and the table by their own class names to move the focus after a month
 * or a day is pressed; those names carry no style, so the parts keep them beside the template's classes.
 */
export const CALENDAR_PARTS = {
  root: { class: 'contents' },
  header: { class: 'flex items-center justify-between' },
  pcPrevButton: { root: { class: `p-datepicker-prev-button ${MONTH_BUTTON}` } },
  pcNextButton: { root: { class: `p-datepicker-next-button ${MONTH_BUTTON}` } },
  title: { class: 'flex gap-1 font-heading text-body font-medium' },
  /** The title only reads: pressing the month or the year would switch to the library's month or year view, which the design has no look for, so both buttons are disabled. */
  selectMonth: { class: 'cursor-default disabled:opacity-100', disabled: true },
  selectYear: { class: 'cursor-default disabled:opacity-100', disabled: true },
  table: {
    class: 'p-datepicker-calendar w-full table-fixed border-collapse text-center text-body',
  },
  tableHeaderRow: { class: 'text-body-sm text-text-secondary' },
  tableHeaderCell: { class: 'h-8 font-medium' },
  tableBody: { class: DAY_STATES },
  /** The library pads its day cells; the template's day fills its cell. */
  dayCell: { class: 'p-0' },
  month: { class: 'flex flex-col gap-3' },
} as const;

/** The library rounds its days (a circle); the design's day has no radius of its own, whatever the brand's corners (DEF-DS-02). */
export const CALENDAR_DAY_CLASS = 'rounded-none';
