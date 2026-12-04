/** What the change page shows. */
export enum ChangeView {
  Loading = 'loading',
  NotFound = 'not-found',
  Error = 'error',
  /** The booking can no longer be changed (BKG-LC-002). */
  WindowClosed = 'window-closed',
  Form = 'form',
}
