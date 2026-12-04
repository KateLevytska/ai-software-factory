import { Resource } from '@angular/core';
import { LoadStatus } from '@shared/models/load-status.enum';
import { chooseLoadStatus } from './choose-load-status.util';

/** The view state of a resource read (FE-ERR-02): loading, failed, empty as the page says, or ready. */
export function chooseResourceStatus(resource: Resource<unknown>, empty: boolean): LoadStatus {
  return chooseLoadStatus({
    loading: resource.isLoading(),
    failed: Boolean(resource.error()),
    empty,
  });
}
