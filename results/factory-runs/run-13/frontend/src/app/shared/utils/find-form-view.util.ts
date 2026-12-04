import { HttpStatusCode } from '@angular/common/http';
import { toAppError } from '@core/errors/to-app-error';
import { FormView } from '@shared/models/form-view.enum';

/**
 * What a record's form page shows (FE-ERR-02): a new record has its form, unless what it hangs on
 * (its hotel) is gone; an existing one has the loading state while it is read — a retry shows its
 * loading before its old error —, «not found» on a 404, the failed-read state on any other failure,
 * else its form.
 */
export function findFormView(state: {
  readonly creating: boolean;
  /** The record a new one hangs on is not there (404). */
  readonly parentGone: boolean;
  readonly loading: boolean;
  readonly error: unknown;
  readonly hasValue: boolean;
}): FormView {
  if (state.creating) return state.parentGone ? FormView.NotFound : FormView.Form;
  if (state.loading) return FormView.Loading;
  if (state.error) {
    return toAppError(state.error).status === HttpStatusCode.NotFound
      ? FormView.NotFound
      : FormView.Error;
  }
  return state.hasValue ? FormView.Form : FormView.Loading;
}
