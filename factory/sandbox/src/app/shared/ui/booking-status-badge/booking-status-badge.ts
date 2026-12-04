import { Component, computed, input } from '@angular/core';
import { BookingStatus } from '@shared/models/booking-status.enum';
import { Tone } from '@shared/models/tone.enum';

const PRESENTATION: Record<BookingStatus, { label: string; tone: Tone }> = {
  [BookingStatus.Confirmed]: { label: 'Confirmed', tone: Tone.Success },
  [BookingStatus.InProgress]: { label: 'In progress', tone: Tone.Warning },
  [BookingStatus.Completed]: { label: 'Completed', tone: Tone.Neutral },
  [BookingStatus.Cancelled]: { label: 'Cancelled', tone: Tone.Error },
};

/** The background of each tone (theme tokens). */
const TONE_BACKGROUND: Record<Tone, string> = {
  [Tone.Info]: 'bg-info-soft',
  [Tone.Success]: 'bg-success-soft',
  [Tone.Warning]: 'bg-warning-soft',
  [Tone.Neutral]: 'bg-background',
  [Tone.Error]: 'bg-danger-soft',
};

/** Booking state as a label with a tone; the label is always shown, colour is never the only signal (BKG-LC-001). */
@Component({
  selector: 'acme-booking-status-badge',
  templateUrl: './booking-status-badge.html',
})
export class BookingStatusBadge {
  readonly status = input.required<BookingStatus>();

  protected readonly presentation = computed(() => PRESENTATION[this.status()]);
  protected readonly background = computed(() => TONE_BACKGROUND[this.presentation().tone]);
}
