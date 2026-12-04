import { describe, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@env/environment';
import { apiBaseUrlInterceptor } from './api-base-url.interceptor';

describe('apiBaseUrlInterceptor', () => {
  const setUp = () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiBaseUrlInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    return { http: TestBed.inject(HttpClient), backend: TestBed.inject(HttpTestingController) };
  };

  it("puts the API's base URL before an API path", () => {
    const { http, backend } = setUp();
    http.get('/hotels').subscribe();
    backend.expectOne(`${environment.apiBaseUrl}/hotels`).flush([]);
    backend.verify();
  });

  it("leaves the site's static files and other hosts alone", () => {
    const { http, backend } = setUp();
    http.get('/brand/icons/wifi.svg', { responseType: 'text' }).subscribe();
    http.get('https://example.org/x').subscribe();
    backend.expectOne('/brand/icons/wifi.svg').flush('');
    backend.expectOne('https://example.org/x').flush({});
    backend.verify();
  });
});
