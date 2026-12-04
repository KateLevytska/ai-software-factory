import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '@env/environment';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import { SessionService } from '@core/auth/session-service/session-service';
import type { AppError } from '@core/errors/app-error.model';
import { RuleId } from '@core/config/rule-id.enum';
import { APP_INTERCEPTORS } from './app-interceptors';
import { Role } from '@shared/api/generated/api-models';
import { buildSession } from '../../testing/form-fixtures';

/** The whole chain as the app registers it: token, refresh on 401, errors as AppError (FE-HTTP-01 … 04). */
describe('APP_INTERCEPTORS', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  const buildApiUrl = (path: string) => `${environment.apiBaseUrl}${path}`;
  const unauthorized = { status: 401, statusText: 'Unauthorized' };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([...APP_INTERCEPTORS])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    TestBed.inject(SessionService).start({
      ...buildSession(Role.Customer),
      accessToken: 'old',
      refreshToken: 'refresh',
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('refreshes on 401 and retries with the new token', () => {
    const results: unknown[] = [];
    http.get(buildApiUrl('/bookings/me')).subscribe(result => results.push(result));

    const first = backend.expectOne(buildApiUrl('/bookings/me'));
    expect(first.request.headers.get('Authorization')).toBe('Bearer old');
    first.flush(null, unauthorized);
    backend
      .expectOne(buildApiUrl(AuthEndpoint.Refresh))
      .flush({ ...buildSession(Role.Customer), accessToken: 'new' });

    const retry = backend.expectOne(buildApiUrl('/bookings/me'));
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new');
    retry.flush(['B-1']);
    expect(results).toEqual([['B-1']]);
  });

  it('gives the caller an AppError when the refresh fails, and signs out', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    let failure: AppError | null = null;
    http
      .get(buildApiUrl('/bookings/me'))
      .subscribe({ error: (error: AppError) => (failure = error) });

    backend.expectOne(buildApiUrl('/bookings/me')).flush(null, unauthorized);
    backend.expectOne(buildApiUrl(AuthEndpoint.Refresh)).flush(null, unauthorized);

    expect(failure).toEqual(expect.objectContaining({ status: 401, rule: null }));
    expect(navigate).toHaveBeenCalled();
  });

  it('turns a problem of the server into an AppError with its detail and rule', () => {
    let failure: AppError | null = null;
    http
      .post(buildApiUrl('/bookings'), {})
      .subscribe({ error: (error: AppError) => (failure = error) });

    const conflict = {
      title: 'Conflict',
      status: 409,
      detail: 'The room is taken for these nights.',
      rule: RuleId.BkgInv001,
    };
    backend
      .expectOne(buildApiUrl('/bookings'))
      .flush(conflict, { status: 409, statusText: 'Conflict' });

    expect(failure).toEqual({
      status: 409,
      message: 'The room is taken for these nights.',
      rule: RuleId.BkgInv001,
      fieldErrors: {},
    });
  });
});
