import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { __nameCamel__Interceptor } from './__name__.interceptor';

describe('__nameCamel__Interceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([__nameCamel__Interceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('passes the request through', () => {
    let body: unknown;
    http.get('/api/ping').subscribe(response => (body = response));
    backend.expectOne('/api/ping').flush({ ok: true });
    expect(body).toEqual({ ok: true });
  });
});
