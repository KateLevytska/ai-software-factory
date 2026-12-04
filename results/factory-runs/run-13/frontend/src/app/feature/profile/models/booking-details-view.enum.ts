/** What the details dialog shows (FE-ERR-02): the read while it runs, the booking, the answer that it is not the customer's, or a failed read. */
export enum BookingDetailsView {
  Loading = 'loading',
  Loaded = 'loaded',
  NotFound = 'not-found',
  Failed = 'failed',
}
