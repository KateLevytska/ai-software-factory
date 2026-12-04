import { HttpStatusCode } from '@angular/common/http';
import type { AppError } from '@core/errors/app-error.model';
import { SIGN_IN_TEXT } from '../models/sign-in.constants';
import type { SignInFailure } from '../models/sign-in-failure.model';

const SECONDS_PER_MINUTE = 60;

/**
 * What the alert over the form says (AC-3, DEF-SEC-02, DEF-SEC-01): one message for wrong
 * credentials — it never says which one was wrong — with the attempts left, how many minutes to wait
 * when the sign-in is locked, and one message for any other failure. A refusal that names fields is
 * shown at them instead (FE-ERR-03), so it gives no alert; nor does a request that did not fail, nor an
 * e-mail that is not confirmed yet (403): the page opens the code step for it (UC-4).
 */
export function describeSignInFailure(error: AppError | null): SignInFailure | null {
  if (error === null || Object.keys(error.fieldErrors).length > 0) return null;
  if (error.status === HttpStatusCode.Forbidden) return null;
  if (error.status === HttpStatusCode.Unauthorized)
    return {
      title: SIGN_IN_TEXT.wrongTitle,
      text:
        error.attemptsLeft === null
          ? SIGN_IN_TEXT.wrongHint
          : SIGN_IN_TEXT.attemptsLeft(error.attemptsLeft),
    };
  if (error.status === HttpStatusCode.TooManyRequests)
    return {
      title: SIGN_IN_TEXT.lockedTitle,
      text:
        error.retryAfterSeconds === null
          ? SIGN_IN_TEXT.lockedNoTime
          : SIGN_IN_TEXT.locked(
              Math.max(1, Math.ceil(error.retryAfterSeconds / SECONDS_PER_MINUTE))
            ),
    };
  return { title: SIGN_IN_TEXT.failedTitle, text: SIGN_IN_TEXT.failedText };
}
