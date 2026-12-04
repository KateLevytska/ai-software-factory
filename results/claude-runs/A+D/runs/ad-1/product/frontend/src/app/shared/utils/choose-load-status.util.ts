import { LoadStatus } from '@shared/models/load-status.enum';

/** Where a read is, from its resource's state: one template branch per status (FE-ERR-02). */
export function chooseLoadStatus(read: {
  loading: boolean;
  failed: boolean;
  empty: boolean;
}): LoadStatus {
  if (read.loading) return LoadStatus.Loading;
  if (read.failed) return LoadStatus.Failed;
  return read.empty ? LoadStatus.Empty : LoadStatus.Ready;
}
