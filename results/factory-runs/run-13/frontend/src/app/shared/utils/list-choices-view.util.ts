import { ListView } from '@shared/models/list-view.enum';

/** The part of a resource the view needs. */
interface ChoicesResource {
  isLoading(): boolean;
  error(): unknown;
  hasValue(): boolean;
}

/** What a step's choices show: loading, the failed read (it can be tried again), none free, or the choices (FE-ERR-02). */
export function listChoicesView(resource: ChoicesResource, choices: readonly unknown[]): ListView {
  if (resource.isLoading()) return ListView.Loading;
  if (resource.error()) return ListView.Error;
  if (!resource.hasValue()) return ListView.Loading;
  return choices.length === 0 ? ListView.Empty : ListView.Loaded;
}
