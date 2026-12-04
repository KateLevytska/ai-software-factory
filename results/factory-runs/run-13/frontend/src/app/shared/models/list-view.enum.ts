/** What the area of a list shows (FE-ERR-02): one state at a time, shared by the screens whose list loads, fails, is empty or is shown. */
export enum ListView {
  Loading = 'loading',
  Error = 'error',
  Empty = 'empty',
  Loaded = 'loaded',
}
