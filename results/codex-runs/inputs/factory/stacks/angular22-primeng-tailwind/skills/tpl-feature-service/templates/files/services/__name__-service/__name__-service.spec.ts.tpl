import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { __Name__Service } from './__name__-service';
import { __Name__Endpoint } from '../../models/__name__-endpoint.enum';

describe('__Name__Service', () => {
  let service: __Name__Service;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(__Name__Service);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('stays idle without a query, then requests the list with its params', async () => {
    const query = signal<Record<string, string> | undefined>(undefined);
    const list = TestBed.runInInjectionContext(() => service.listResource(query));
    TestBed.tick();
    http.expectNone(() => true);

    query.set({ page: '1' });
    TestBed.tick(); // starts the request; whenStable() would wait for it forever
    const req = http.expectOne(request => request.url === __Name__Endpoint.List);
    expect(req.request.params.get('page')).toBe('1');
    req.flush([{ id: 'a' }]);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(list.value()).toEqual([{ id: 'a' }]);
  });

  it('removes an item with DELETE', () => {
    let done = false;
    service.remove('a b').subscribe(() => (done = true));

    const req = http.expectOne('/__name__/a%20b');
    expect(req.request.method).toBe('DELETE');
    req.flush(null);

    expect(done).toBe(true);
  });
});
