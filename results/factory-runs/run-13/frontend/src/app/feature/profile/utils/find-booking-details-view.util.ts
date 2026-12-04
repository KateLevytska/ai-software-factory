import { HttpStatusCode } from '@angular/common/http';
import { toAppError } from '@core/errors/to-app-error';
import { BookingDetailsView } from '../models/booking-details-view.enum';

/**
 * What the details dialog shows for the read of a booking: the loading state while it runs (a retry
 * included, though a reloading resource still holds its old error), else its error by status — a
 * booking that is not the customer's is a 404 — else the booking.
 */
export function findBookingDetailsView(error: unknown, loading: boolean): BookingDetailsView {
  if (loading) return BookingDetailsView.Loading;
  if (!error) return BookingDetailsView.Loaded;
  return toAppError(error).status === HttpStatusCode.NotFound
    ? BookingDetailsView.NotFound
    : BookingDetailsView.Failed;
}
