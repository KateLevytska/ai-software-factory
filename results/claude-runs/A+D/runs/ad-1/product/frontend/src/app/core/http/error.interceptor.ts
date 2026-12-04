import { HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { toAppError } from '@core/errors/to-app-error';

/** Turns every HTTP failure into an AppError for the callers (FE-HTTP-04, FE-ERR-01). */
export const errorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(catchError((error: unknown) => throwError(() => toAppError(error))));
