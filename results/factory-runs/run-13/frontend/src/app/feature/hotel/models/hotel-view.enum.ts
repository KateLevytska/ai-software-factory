/** What the page shows of the hotel (FE-ERR-02): one state at a time. */
export enum HotelView {
  Loading = 'loading',
  NotFound = 'not-found',
  Error = 'error',
  Loaded = 'loaded',
}

/** What the rooms' area shows (FE-ERR-02): one state at a time. */
export enum RoomsView {
  /** The page opened without dates: nothing is searched. */
  NoDates = 'no-dates',
  /** The dates are wrong, or the API named a field of the search: only the search shows, to fix it. */
  Idle = 'idle',
  Loading = 'loading',
  Error = 'error',
  Empty = 'empty',
  Loaded = 'loaded',
}
