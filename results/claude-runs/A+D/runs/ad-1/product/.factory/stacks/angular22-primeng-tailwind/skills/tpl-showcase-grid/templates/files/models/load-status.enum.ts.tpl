/** Where a list read from the API is: one template branch per value (FE-UI-02, `ui.states`). */
export enum LoadStatus {
  Loading = 'loading',
  Ready = 'ready',
  Empty = 'empty',
  Failed = 'failed',
}
