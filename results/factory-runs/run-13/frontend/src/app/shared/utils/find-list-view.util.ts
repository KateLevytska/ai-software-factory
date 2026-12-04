import { ListView } from '@shared/models/list-view.enum';

/**
 * Which state of a list a screen shows (FE-ERR-02): loading while the request runs or has no answer
 * yet — a retry shows its loading before its old error —, the error when it failed, empty when the
 * answer holds no item, else the list. `total` is the count of all items, `undefined` before an answer.
 */
export function findListView(state: {
  readonly loading: boolean;
  readonly failed: boolean;
  readonly total: number | undefined;
}): ListView {
  if (state.loading) return ListView.Loading;
  if (state.failed) return ListView.Error;
  if (state.total === undefined) return ListView.Loading;
  return state.total === 0 ? ListView.Empty : ListView.Loaded;
}
