import { Component, computed, input, model, output } from '@angular/core';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { DialogVariant } from '@shared/models/dialog-variant.enum';
import { PRELOADER_TEXT } from '@shared/models/preloader.constants';
import { Alert } from '@shared/ui/alert/alert';
import { BookingDetails } from '@shared/ui/booking-details/booking-details';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Dialog } from '@shared/ui/dialog/dialog';
import { SkeletonCard } from '@shared/ui/skeleton-card/skeleton-card';
import { StaySummary } from '@shared/ui/stay-summary/stay-summary';
import { BookingDetailsView } from '../../models/booking-details-view.enum';
import { MY_BOOKINGS_TEXT } from '../../models/my-bookings.constants';
import { RejectionReason } from '../rejection-reason/rejection-reason';
import type { MyBookingDetailsViewModel } from '../../models/my-bookings.model';

/**
 * The details of one booking in a dialog (`ht-dialog` `wide`, `ht-booking-details`): the room, the
 * state, the reason of a rejection, the stay and when the booking was made. A booking that is not
 * the customer's says so, and a failed read offers a retry. Closing it (×, Escape, a click outside,
 * «Закрити») sets `open` to false; the page owns the booking and what the address says.
 */
@Component({
  selector: 'ht-booking-details-dialog',
  imports: [
    Alert,
    Badge,
    BookingDetails,
    Button,
    Dialog,
    RejectionReason,
    SkeletonCard,
    StaySummary,
  ],
  templateUrl: './booking-details-dialog.html',
  host: { class: 'contents' },
})
export class BookingDetailsDialog {
  readonly open = model(false);
  readonly view = input.required<BookingDetailsView>();
  /** The booking to show while the view is `loaded`. */
  readonly booking = input<MyBookingDetailsViewModel | null>(null);
  readonly retried = output();

  protected readonly text = MY_BOOKINGS_TEXT;
  protected readonly views = BookingDetailsView;
  protected readonly loadingLabel = PRELOADER_TEXT.label;
  /** The heading names what the dialog is about: the hotel, a booking that is not found, or the details that failed to load. */
  protected readonly heading = computed(() => {
    const hotelName = this.booking()?.hotelName;
    if (this.view() === BookingDetailsView.NotFound) return MY_BOOKINGS_TEXT.notFoundTitle;
    return this.view() === BookingDetailsView.Loaded && hotelName
      ? MY_BOOKINGS_TEXT.detailsTitle(hotelName)
      : MY_BOOKINGS_TEXT.detailsHeading;
  });
  protected readonly dialogVariant = computed(() =>
    this.view() === BookingDetailsView.Loaded ? DialogVariant.Wide : DialogVariant.Default
  );
  protected readonly secondary = ButtonVariant.Secondary;

  protected close(): void {
    this.open.set(false);
  }
}
