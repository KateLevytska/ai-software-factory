import { Params } from '@angular/router';
import { AuthQueryParam } from './auth-query-param.enum';

/** The query that carries the page the visitor wanted from one sign-in page to the other (sign-in ↔ registration); none when there is none. */
export function buildReturnQuery(returnUrl: string | undefined): Params {
  return returnUrl ? { [AuthQueryParam.ReturnUrl]: returnUrl } : {};
}
