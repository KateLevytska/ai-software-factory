import { Component, computed, input } from '@angular/core';
import { STAY_SUMMARY_TEXT } from './stay-summary.constants';

/**
 * The stay as a list of terms (`ht-stay-summary`): check-in with the hotel's check-in time, check-out,
 * the guests, the price per night and the total for the nights. The screen says every value in words
 * and money of the product (the shared formatters); the component only lays them out.
 */
@Component({
  selector: 'ht-stay-summary',
  templateUrl: './stay-summary.html',
  host: { class: 'contents' },
})
export class StaySummary {
  readonly checkIn = input.required<string>();
  /** The hotel's check-in time, «14:00»; none leaves it out. */
  readonly checkInTime = input<string | null>(null);
  readonly checkOut = input.required<string>();
  readonly guests = input.required<string>();
  readonly pricePerNight = input.required<string>();
  /** The nights in words, «3 ночі». */
  readonly nights = input.required<string>();
  readonly priceForStay = input.required<string>();

  protected readonly text = STAY_SUMMARY_TEXT;
  /** The check-in day, with the hotel's check-in time after it when there is one. */
  protected readonly checkInText = computed(() => {
    const time = this.checkInTime();
    return time ? `${this.checkIn()}, ${STAY_SUMMARY_TEXT.from(time)}` : this.checkIn();
  });
}
