import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AppError } from '@core/errors/app-error.model';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  it('F-02 AC-3: delivers an AppError built from the problem of the server', () => {
    let received: AppError | undefined;
    http.post('/api/items', {}).subscribe({ error: (error: AppError) => (received = error) });
    backend.expectOne('/api/items').flush(
      {
        type: 'about:blank',
        title: 'ValidationError',
        status: 422,
        detail: 'The request is not valid.',
        errors: [{ field: 'email', message: 'Invalid email' }],
      },
      { status: 422, statusText: 'Unprocessable Entity' }
    );
    expect(received).toEqual({
      status: 422,
      message: 'The request is not valid.',
      rule: null,
      fieldErrors: { email: 'Invalid email' },
      attemptsLeft: null,
      retryAfterSeconds: null,
    });
  });
});
