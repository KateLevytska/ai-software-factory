---
name: fe-testing-services
description: Shows how services, resources, stores and interceptors are tested on this stack with HttpTestingController - request shape, response mapping, error mapping, single-flight refresh and real coverage gates. Use when writing or fixing tests for anything that talks to the API or holds shared state.
---

# Testing services and HTTP

Rules: FE-TEST-02, FE-TEST-04, FE-TEST-05, FE-TEST-07.

## Service with a write method

```ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { OrdersService } from './orders-service';

describe('OrdersService', () => {
  let service: OrdersService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(OrdersService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-04 AC-2: cancels an order with DELETE /orders/{id}', () => {
    let done = false;
    service.cancel('o-1').subscribe(() => (done = true));

    const req = http.expectOne('/orders/o-1'); // the path; the app's interceptor adds the base URL
    expect(req.request.method).toBe('DELETE');
    req.flush(null);

    expect(done).toBe(true);
  });
});
```

## Resource-based reads

Create the resource inside `TestBed.runInInjectionContext`, set its input signal, then call `TestBed.tick()` to start the request — **not** `whenStable()`, which waits for the pending request and never resolves. Then `http.expectOne(...)`, assert URL and params, flush a DTO, `await TestBed.inject(ApplicationRef).whenStable()`, and assert `resource.value()` contains the **mapped view model**, not the DTO. `tpl-feature-service` generates this test.

## What every service spec covers

- [ ] Request: method, the API path built from the endpoint enum (`buildApiPath`), params and body — no base URL: the app's interceptor adds it.
- [ ] Response mapping DTO → view model, including optional fields.
- [ ] Failure: an `AppError` reaches the caller (with the error interceptor provided when relevant).
- [ ] Store services: each method's effect on the readonly signals; immutability of returned collections.

## Interceptors

Provide one interceptor with `provideHttpClient(withInterceptors([refreshInterceptor]))` plus the `SessionService`. Required cases: token added only for API URLs; two parallel 401 responses produce exactly **one** refresh request; a failed refresh signs out; the server's problem becomes `AppError` (`detail` → `message`, `rule`, `errors[]` → `fieldErrors`). Then the whole chain once, as the app registers it (`withInterceptors([...APP_INTERCEPTORS])`): a 401 is refreshed and retried, a failed refresh reaches the caller as `AppError` 401 — the interceptors can each pass alone while their order breaks the refresh.

## Coverage (FE-TEST-07)

`commands.test` runs with coverage; the Quality Service enforces `qualityGates.coverageNewFiles` and `coverageGlobal` from `stack.yaml`. Never replace the coverage script with a no-op (the reference's `test:coverage` was `echo 'Skipping test coverage'`) and never lower a threshold to pass.
