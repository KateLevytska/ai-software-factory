import { Component, input } from '@angular/core';
import { Alert } from '@shared/ui/alert/alert';
import { MY_BOOKINGS_TEXT } from '../../models/my-bookings.constants';

/**
 * Why the hotel rejected a booking (`ht-alert`): its title and the reason in the hotel's words.
 * Nothing is drawn for a booking with no reason, so the details need no branch of their own.
 */
@Component({
  selector: 'ht-rejection-reason',
  imports: [Alert],
  templateUrl: './rejection-reason.html',
  host: { class: 'contents' },
})
export class RejectionReason {
  readonly reason = input<string | null>(null);

  protected readonly text = MY_BOOKINGS_TEXT;
}
