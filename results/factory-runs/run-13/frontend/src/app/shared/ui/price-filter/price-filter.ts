import {
  Component,
  LOCALE_ID,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { EMPTY_PRICE_RANGE, PriceRange } from '@shared/models/price-range.model';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { NO_BREAK_SPACE } from '@shared/models/typography.constants';
import { Button } from '@shared/ui/button/button';
import { Icon } from '@shared/ui/icon/icon';
import { NumberField } from '@shared/ui/number-field/number-field';
import { Popover } from '@shared/ui/popover/popover';
import { findCurrencySymbol } from '@shared/utils/find-currency-symbol.util';
import { formatPrice } from '@shared/utils/format-price.util';
import { PRICE_FILTER_TEXT, PRICE_FILTER_TRIGGER } from './price-filter.constants';

/**
 * The price filter (`ht-price-filter`): a trigger that opens a popover with the range «від — до» a
 * night. «Застосувати» hands the range to the screen (`applied`); «Очистити» hands an empty one. While
 * «від» is more than «до» the field has an error (`aria-invalid`, its reason shown), «Застосувати»
 * sends nothing and the popover stays open — an outside click does not close it, Escape does and
 * drops the draft. The panel lies over the page (in the body), so its reason is drawn by state, not
 * by the trigger's `group`.
 */
@Component({
  selector: 'ht-price-filter',
  imports: [Button, Icon, NumberField, Popover],
  templateUrl: './price-filter.html',
  host: { class: 'contents' },
})
export class PriceFilter {
  /** The range now applied. */
  readonly value = input<PriceRange>(EMPTY_PRICE_RANGE);
  /** The API refused the applied range: the trigger is drawn in the danger colour and says why under it, until the range changes. */
  readonly refused = input(false);
  /** The person applied a right range, or cleared it. */
  readonly applied = output<PriceRange>();

  private readonly locale = inject(LOCALE_ID);
  private readonly currency = PRODUCT_CONFIG.identity.currency;
  private readonly panel = viewChild.required(Popover);
  protected readonly text = PRICE_FILTER_TEXT;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly units = `${findCurrencySymbol(this.currency, this.locale)}${NO_BREAK_SPACE}${PRICE_FILTER_TEXT.perNight}`;
  protected readonly open = signal(false);
  /** What the two fields hold until it is applied. */
  protected readonly draft = linkedSignal<PriceRange>(() => this.value());
  protected readonly invalid = computed(() => this.wrong() || this.refused());
  protected readonly wrong = computed(() => {
    const { from, to } = this.draft();
    return from !== null && to !== null && from > to;
  });
  protected readonly triggerClass = computed(
    () => PRICE_FILTER_TRIGGER[this.open() ? 'open' : 'closed']
  );
  protected readonly summary = computed(() => {
    const { from, to } = this.value();
    const show = (amount: number | null) =>
      amount === null ? null : formatPrice(amount, this.currency, this.locale);
    return from === null && to === null
      ? PRICE_FILTER_TEXT.label
      : PRICE_FILTER_TEXT.range(show(from), show(to));
  });

  protected toggle(event: Event): void {
    this.panel().toggle(event);
  }

  protected setFrom(from: number | null): void {
    this.draft.update(range => ({ ...range, from }));
  }

  protected setTo(to: number | null): void {
    this.draft.update(range => ({ ...range, to }));
  }

  protected apply(): void {
    if (this.wrong()) return;
    this.applied.emit(this.draft());
    this.panel().hide();
  }

  protected clear(): void {
    this.draft.set(EMPTY_PRICE_RANGE);
    this.applied.emit(EMPTY_PRICE_RANGE);
    this.panel().hide();
  }

  /** The panel closed without applying: the fields go back to the applied range. */
  protected close(): void {
    this.open.set(false);
    this.draft.set(this.value());
  }
}
