import {
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
} from '@angular/core';
import { FormField, FormValueControl, ValidationError, form } from '@angular/forms/signals';
import { ButtonDirective } from 'primeng/button';
import { DatePicker } from 'primeng/datepicker';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { FieldLabels } from '@core/theme/field-labels.enum';
import { readFieldLabels } from '@core/theme/read-field-labels.util';
import { CALENDAR_CONFIG } from '../../config/calendar.config';
import { DatePanelLook, DateTriggerLook } from '../../models/date-range-look.enum';
import { DateRangeTexts } from '../../models/date-range-texts.model';
import { StayRange } from '../../models/stay-range.model';
import { countStayNights } from '../../utils/count-stay-nights.util';
import { formatShownDate } from '../../utils/format-shown-date.util';
import { fromIsoDate } from '../../utils/from-iso-date.util';
import { toIsoDate } from '../../utils/to-iso-date.util';
import { Icon } from '@shared/ui/icon/icon';

let nextId = 0;

/** The visible label over a trigger, or only its accessible name (DEF-DS-04). */
const LABEL_LOOK = {
  [FieldLabels.Visible]: 'text-body-sm font-medium text-text',
  [FieldLabels.Hidden]: 'sr-only',
} as const satisfies Record<FieldLabels, string>;

/** One trigger of the field: its label, its value, the id its button is named by. */
interface DateTrigger {
  readonly labelId: string;
  readonly label: string;
  readonly value: string;
}

/** A day `days` after another, as a local calendar day. */
function addDays(day: Date, days: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + days);
}

/** The calendar's selection as a stay, once both days are chosen and check-out is later. */
function toStay(dates: readonly (Date | null)[] | null): StayRange | null {
  const [checkIn, checkOut] = dates ?? [];
  if (!checkIn || !checkOut || checkOut <= checkIn) return null;
  return { checkIn: toIsoDate(checkIn), checkOut: toIsoDate(checkOut) };
}

/**
 * A stay's dates as one Signal Forms field (patterns resource-catalog, resource-details, staff-desk):
 * two triggers — check-in and check-out — open one range calendar of `ui.calendarMonths` month(s),
 * as wide as the field (DEF-UI-13); the choice is a draft until Apply, Clear empties it, Esc or a
 * click outside closes the panel and keeps the value. After a check-in an earlier day becomes the
 * new check-in, the chosen check-in pressed again clears the choice, and only the days past the
 * longest stay are closed. While open, the host carries `data-panel-open`, so the card holding it
 * (`panel-host`) rises over the sections after it (DEF-DS-05).
 */
@Component({
  selector: 'ht-date-range-field',
  imports: [Icon, FormField, ButtonDirective, DatePicker],
  templateUrl: './date-range-field.html',
  host: {
    class: 'relative block',
    '[attr.data-panel-open]': 'open() ? "" : null',
    '(keydown.escape)': 'close()',
    '(document:click)': 'closeOutside($event)',
  },
})
export class DateRangeField implements FormValueControl<StayRange | null> {
  readonly value = model<StayRange | null>(null);
  readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);
  readonly touched = input(false);
  readonly touch = output<void>();
  readonly texts = input.required<DateRangeTexts>();
  readonly minDate = input<Date | null>(null);
  readonly maxDate = input<Date | null>(null);
  /** In a dialog the calendar stays in the flow, so the dialog never cuts it (DEF-UI-13). */
  readonly inFlow = input(false);
  /** The longest period one choice spans: a stay's longest by default; none for a report's period. */
  readonly longestNights = input<number | null>(PRODUCT_CONFIG.domain.stay.maxNights);
  /** The product's choice of labels (`PRODUCT_CONFIG.brand.fieldLabels`, DEF-DS-04). */
  readonly labels = input(readFieldLabels());

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly panelId = `ht-stay-${nextId++}`;
  protected readonly firstDayOfWeek = CALENDAR_CONFIG.firstDayOfWeek;
  protected readonly months = PRODUCT_CONFIG.ui.calendarMonths;
  protected readonly labelLook = computed(() => LABEL_LOOK[this.labels()]);
  protected readonly open = signal(false);
  /** The month the calendar opens on: the chosen check-in's, so one month still shows the stay. */
  protected readonly shownMonth = signal<Date | undefined>(undefined);
  protected readonly triggerLook = computed(() =>
    this.open() ? DateTriggerLook.Open : DateTriggerLook.Closed
  );
  protected readonly panelLook = computed(() =>
    this.inFlow() ? DatePanelLook.InFlow : DatePanelLook.Overlay
  );
  protected readonly draft = linkedSignal<Date[] | null>(() => {
    const stay = this.value();
    return stay ? [fromIsoDate(stay.checkIn), fromIsoDate(stay.checkOut)] : null;
  });
  protected readonly draftForm = form(this.draft);
  protected readonly draftStay = computed(() => toStay(this.draft()));
  protected readonly summary = computed(() => {
    const stay = this.draftStay();
    return stay ? this.texts().summary(stay, countStayNights(stay)) : this.texts().pickBoth;
  });
  /** With only a check-in chosen, the last day offered is the check-in plus the longest stay. */
  protected readonly lastOfferedDay = computed(() => {
    const [checkIn, checkOut] = this.draft() ?? [];
    const last = this.maxDate();
    const nights = this.longestNights();
    if (!checkIn || checkOut || nights === null) return last;
    const longest = addDays(checkIn, nights);
    return last && last < longest ? last : longest;
  });
  protected readonly triggers = computed((): readonly DateTrigger[] => [
    {
      labelId: `${this.panelId}-in`,
      label: this.texts().checkIn,
      value: this.showDay(this.value()?.checkIn, this.texts().checkIn),
    },
    {
      labelId: `${this.panelId}-out`,
      label: this.texts().checkOut,
      value: this.showDay(this.value()?.checkOut, this.texts().checkOut),
    },
  ]);
  protected readonly messages = computed(() =>
    this.touched()
      ? this.errors()
          .map(error => error.message ?? '')
          .filter(Boolean)
      : []
  );

  protected toggle(): void {
    if (!this.open()) this.shownMonth.set(this.draft()?.[0]);
    this.open.update(open => !open);
  }

  protected clear(): void {
    this.draft.set(null);
  }

  /** The chosen check-in pressed again leaves no choice (the calendar makes it a one-day range). */
  protected pickDay(): void {
    const [checkIn, checkOut] = this.draft() ?? [];
    if (checkIn && checkOut && checkOut.getTime() === checkIn.getTime()) this.draft.set(null);
  }

  protected apply(): void {
    this.value.set(this.draftStay());
    this.touch.emit();
    this.open.set(false);
  }

  protected close(): void {
    this.open.set(false);
  }

  protected closeOutside(event: Event): void {
    if (event.target instanceof Node && !this.host.nativeElement.contains(event.target))
      this.close();
  }

  /** The chosen day; an empty trigger with the labels hidden names itself, so check-in and check-out differ (DEF-DS-04). */
  private showDay(isoDate: string | undefined, label: string): string {
    if (isoDate) return formatShownDate(isoDate);
    return this.labels() === FieldLabels.Hidden ? label : this.texts().empty;
  }
}
