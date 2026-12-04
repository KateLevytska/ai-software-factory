import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '@env/environment';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import { SessionService } from '@core/auth/session-service/session-service';
import { apiBaseUrlInterceptor } from './api-base-url.interceptor';
import { refreshInterceptor } from './refresh.interceptor';
import { Role } from '@shared/api/generated/api-models';
import { buildSession } from '../../testing/form-fixtures';

describe('refreshInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  const buildApiUrl = (path: string) => `${environment.apiBaseUrl}${path}`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        // The session asks for AuthEndpoint.Refresh as a path; the base URL comes from its interceptor, as in the app.
        provideHttpClient(withInterceptors([apiBaseUrlInterceptor, refreshInterceptor])),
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

  it('refreshes once for parallel 401s and retries each request with the new token', () => {
    const results: unknown[] = [];
    http.get(buildApiUrl('/a')).subscribe(result => results.push(result));
    http.get(buildApiUrl('/b')).subscribe(result => results.push(result));

    backend.expectOne(buildApiUrl('/a')).flush(null, { status: 401, statusText: 'Unauthorized' });
    backend.expectOne(buildApiUrl('/b')).flush(null, { status: 401, statusText: 'Unauthorized' });
    backend
      .expectOne(buildApiUrl(AuthEndpoint.Refresh))
      .flush({ ...buildSession(Role.Customer), accessToken: 'new' });

    const retryA = backend.expectOne(buildApiUrl('/a'));
    const retryB = backend.expectOne(buildApiUrl('/b'));
    expect(retryA.request.headers.get('Authorization')).toBe('Bearer new');
    retryA.flush('A');
    retryB.flush('B');
    expect(results).toEqual(['A', 'B']);
  });

  it('passes other errors through untouched', () => {
    let status = 0;
    http.get(buildApiUrl('/a')).subscribe({ error: error => (status = error.status) });
    backend.expectOne(buildApiUrl('/a')).flush(null, { status: 500, statusText: 'Server Error' });
    expect(status).toBe(500);
  });
});
