import {
  Component,
  ElementRef,
  LOCALE_ID,
  computed,
  inject,
  input,
  linkedSignal,
  model,
} from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { DatePicker } from 'primeng/datepicker';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { Button } from '@shared/ui/button/button';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { Icon } from '@shared/ui/icon/icon';
import { CALENDAR_CONFIG } from '../../config/calendar.config';
import { DatePanelPlacement } from '../../models/date-panel-placement.enum';
import { StayRange } from '../../models/stay-range.model';
import { chooseDraftAfterPick } from '../../utils/choose-draft-after-pick.util';
import { countStayNights } from '../../utils/count-stay-nights.util';
import { CalendarDayMeta, describeCalendarDay } from '../../utils/describe-calendar-day.util';
import { formatNights } from '../../utils/format-nights.util';
import { formatShownDate } from '../../utils/format-shown-date.util';
import { findEntryDay } from '../../utils/find-entry-day.util';
import { fromIsoDate } from '../../utils/from-iso-date.util';
import { toIsoDate } from '../../utils/to-iso-date.util';
import { BaseFieldControl } from '../base-field-control/base-field-control';
import {
  CALENDAR_DAY_CLASS,
  CALENDAR_PARTS,
  DATE_RANGE_PARTS,
  DATE_RANGE_TEXT,
} from './date-range-field.constants';

/** The calendar's selection as a stay, once both days are chosen and check-out is later. */
function toStay(dates: readonly (Date | null)[] | null, sameDayAllowed: boolean): StayRange | null {
  const [checkIn, checkOut] = dates ?? [];
  if (
    !checkIn ||
    !checkOut ||
    checkOut < checkIn ||
    (checkOut.getTime() === checkIn.getTime() && !sameDayAllowed)
  ) {
    return null;
  }
  return { checkIn: toIsoDate(checkIn), checkOut: toIsoDate(checkOut) };
}

/**
 * A stay's dates as one Signal Forms field (`ht-date-range-field`): a read-only field showing the
 * range, opening one range calendar of `ui.calendarMonths` month(s), as wide as the field
 * (DEF-UI-13). The choice is a draft until Apply, Clear empties it, Esc or a click outside closes the
 * panel and keeps the value. After a check-in an earlier day becomes the new check-in, a day past
 * the longest stay does too, and the chosen check-in pressed again clears the choice; only days
 * before `minDate` or past `maxDate` — never choosable — are struck through. The summary has its own
 * line above Clear and Apply. With `period` the field chooses a report's period, not a stay: no
 * longest length, one day allowed, and the summary without nights (BKG-RPT-001 limits it only by `maxDate`). While open, the host carries `data-panel-open`, so the card holding it
 * (`panel-host`) rises over the sections after it (DEF-DS-05).
 */
@Component({
  selector: 'ht-date-range-field',
  imports: [Icon, FormField, DatePicker, Button],
  templateUrl: './date-range-field.html',
  host: {
    class: 'relative block',
    '[attr.data-panel-open]': 'open() ? "" : null',
    '(keydown.escape)': 'close()',
    '(document:click)': 'closeOutside($event)',
  },
})
export class DateRangeField extends BaseFieldControl<StayRange | null> {
  readonly value = model<StayRange | null>(null);
  /** What the empty field says; a stay by default, a screen with another period gives its own. */
  readonly placeholder = input<string>(DATE_RANGE_TEXT.placeholder);
  readonly minDate = input<Date | null>(null);
  readonly maxDate = input<Date | null>(null);
  /** In a dialog the calendar stays in the flow, so the dialog never cuts it (DEF-UI-13). */
  readonly inFlow = input(false);
  /** The panel is open when the field appears: the open state of the design system's gallery. */
  readonly startOpen = input(false);
  /** A report's period instead of a stay: any length, one day allowed, no count of nights. */
  readonly period = input(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly locale = inject(LOCALE_ID);
  protected readonly text = DATE_RANGE_TEXT;
  protected readonly parts = DATE_RANGE_PARTS;
  protected readonly buttonVariant = ButtonVariant;
  protected readonly panelId = `${this.ids.input}-panel`;
  protected readonly firstDayOfWeek = CALENDAR_CONFIG.firstDayOfWeek;
  protected readonly months = PRODUCT_CONFIG.ui.calendarMonths;
  protected readonly open = linkedSignal(() => this.startOpen());
  /** The month the calendar opens on: the chosen check-in's, so one month still shows the stay. */
  protected readonly shownMonth = linkedSignal<Date | undefined>(() => {
    const stay = this.value();
    return stay ? fromIsoDate(stay.checkIn) : undefined;
  });
  protected readonly panelLook = computed(
    () =>
      DATE_RANGE_PARTS.panel[this.inFlow() ? DatePanelPlacement.InFlow : DatePanelPlacement.Overlay]
  );
  protected readonly inputLook = computed(() =>
    this.open() ? DATE_RANGE_PARTS.input.open : DATE_RANGE_PARTS.input.closed
  );
  protected readonly draft = linkedSignal<Date[] | null>(() => {
    const stay = this.value();
    return stay ? [fromIsoDate(stay.checkIn), fromIsoDate(stay.checkOut)] : null;
  });
  protected readonly draftForm = form(this.draft);
  protected readonly draftStay = computed(() => toStay(this.draft(), this.period()));
  /** The range as the field shows it: «10 груд. – 13 груд.», empty while no stay is chosen. */
  protected readonly shownRange = computed(() => this.showRange(this.value()));
  protected readonly summary = computed(() => {
    const stay = this.draftStay();
    if (!stay) return this.period() ? DATE_RANGE_TEXT.pickPeriod : DATE_RANGE_TEXT.pickBoth;
    if (this.period()) return this.showRange(stay);
    return DATE_RANGE_TEXT.summary(
      formatNights(countStayNights(stay), this.locale),
      this.showRange(stay)
    );
  });
  /** What each day of the calendar shows of its state (the library's day, its context and the draft). */
  protected readonly calendarPt = computed(() => ({
    ...CALENDAR_PARTS,
    day: ({
      context,
    }: {
      context: { date: { day: number; month: number; year: number }; disabled: boolean };
    }) => ({
      class: CALENDAR_DAY_CLASS,
      ...describeCalendarDay(this.draft(), context.date, !context.disabled),
      tabindex: this.isEntryDay(context.date) ? '0' : '-1',
    }),
  }));

  protected toggle(): void {
    if (!this.open()) this.shownMonth.set(this.draft()?.[0]);
    this.open.update(open => !open);
  }

  protected clear(): void {
    this.draft.set(null);
  }

  /**
   * The chosen check-in pressed again leaves no choice (the calendar makes it a one-day range), and a
   * check-out past the longest stay starts the choice over from that day.
   */
  protected pickDay(): void {
    if (this.period()) return;
    this.draft.set(chooseDraftAfterPick(this.draft(), PRODUCT_CONFIG.domain.stay.maxNights));
  }

  protected apply(): void {
    this.value.set(this.draftStay());
    this.touch.emit();
    this.open.set(false);
  }

  /** Closing an open panel without Apply leaves the field: it is touched (DEF-FLD-10). */
  protected close(): void {
    if (!this.open()) return;
    this.open.set(false);
    this.touch.emit();
  }

  /** Tabbing past the field touches it, unless its panel is open and the focus only moved into it. */
  protected onBlur(): void {
    if (!this.open()) this.touch.emit();
  }

  /** The calendar re-renders its days, so the click's path (not its target) tells where it was. */
  protected closeOutside(event: Event): void {
    if (!event.composedPath().includes(this.host.nativeElement)) this.close();
  }

  /** The one day of a month the Tab key enters; the arrow keys move from it, Enter and Space choose. */
  private isEntryDay(date: CalendarDayMeta): boolean {
    const limits = { minDate: this.minDate(), maxDate: this.maxDate() };
    return findEntryDay(this.draft()?.[0], date, limits) === date.day;
  }

  private showRange(stay: StayRange | null): string {
    if (!stay) return '';
    return DATE_RANGE_TEXT.range(
      formatShownDate(stay.checkIn, this.locale),
      formatShownDate(stay.checkOut, this.locale)
    );
  }
}
