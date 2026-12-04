/** What the list area shows (FE-ERR-02): one state at a time. */
export enum HotelsView {
  /** Nothing is asked: the dates are wrong, or the API named a field of the search. */
  Idle = 'idle',
  /** The API refused the price range: the filters show, with the reason at the price, and no list. */
  Refused = 'refused',
  Loading = 'loading',
  Error = 'error',
  Empty = 'empty',
  Loaded = 'loaded',
}
