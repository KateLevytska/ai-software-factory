import { HttpStatusCode } from '@angular/common/http';
import { toAppError } from '@core/errors/to-app-error';
import { ChangeView } from '../models/change-view.enum';

/** What a change page has read of its booking. */
export interface ChangeReading {
  /** A change was refused for the closed window (BKG-LC-002). */
  readonly windowRefused: boolean;
  readonly loading: boolean;
  readonly error: unknown;
  readonly loaded: boolean;
  /** The API's word on the booking: it may still be changed. */
  readonly canChange: boolean;
}

/** What the page shows (UC-9, UC-17): the loading, not found (404), a failed read, the closed window, or the form. */
export function findChangeView(reading: ChangeReading): ChangeView {
  if (reading.windowRefused) return ChangeView.WindowClosed;
  if (reading.loading) return ChangeView.Loading;
  if (reading.error) {
    return toAppError(reading.error).status === HttpStatusCode.NotFound
      ? ChangeView.NotFound
      : ChangeView.Error;
  }
  if (!reading.loaded) return ChangeView.Loading;
  return reading.canChange ? ChangeView.Form : ChangeView.WindowClosed;
}
