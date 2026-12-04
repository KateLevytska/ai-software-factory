---
name: fe-testing-components
description: Shows how components, pages, guards and validators are tested on this stack with Vitest through the Angular unit-test builder - zoneless TestBed, signal inputs via setInput, DOM and output assertions, AC ids in test names and size limits. Use when writing or fixing any component, page, guard, directive or validator test.
---

# Testing components

Rules: FE-TEST-01 … FE-TEST-03, FE-TEST-05, FE-TEST-06.

Runner: Vitest via the Angular CLI `unit-test` builder, zoneless like the app (FE-TEST-01). Command: `stack.yaml → commands.test`.

## Presentational component

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OrderCard } from './order-card';
import { anOrder } from '../../testing/order.builder';
import { OrderStatus } from '../../models/order-status.enum';

describe('OrderCard', () => {
  let fixture: ComponentFixture<OrderCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [OrderCard] }).compileComponents();
    fixture = TestBed.createComponent(OrderCard);
  });

  it('F-04 AC-2: shows the cancel action only for pending orders', async () => {
    fixture.componentRef.setInput('order', anOrder({ status: OrderStatus.Delivered }));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();

    fixture.componentRef.setInput('order', anOrder({ status: OrderStatus.Pending }));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('button')).not.toBeNull();
  });

  it('F-04 AC-2: emits the order id when cancel is clicked', async () => {
    const emitted: string[] = [];
    fixture.componentInstance.cancelRequested.subscribe(id => emitted.push(id));
    fixture.componentRef.setInput('order', anOrder({ id: 'o-1', status: OrderStatus.Pending }));
    await fixture.whenStable();

    fixture.nativeElement.querySelector('button').click();

    expect(emitted).toEqual(['o-1']);
  });
});
```

## Page

Provide fakes for its services with `{ provide: OrdersService, useValue: fake }`, where the fake returns signals or resources in the states under test (loading, error, empty, content — FE-ERR-02). Assert what the user sees, and that outputs of children trigger the right service call.

## Checklist

- Inputs via `fixture.componentRef.setInput()`; never assign to signal inputs or read `protected` members (FE-TEST-03).
- Wait with `await fixture.whenStable()`; do not add `provideZoneChangeDetection()` — the app is zoneless (the reference ran 40 specs with zones against a zoneless app).
- Query the DOM by role, label or text the user sees; avoid CSS-class selectors that styling changes would break.
- Test names start with the AC id they verify: `it('F-04 AC-3: …')` (FE-TEST-05, `ac-traceability`).
- A `should create` test alone is not coverage.
- Builders for test data live in `<feature>/testing/` (`anOrder(overrides)`); specs stay under 600 lines (FE-TEST-06). The reference had a 3,801-line spec.
- Every component, guard, directive, validator and helper has a sibling spec (FE-TEST-02).

## Guards and validators

Guards: run inside `TestBed.runInInjectionContext(() => roleGuard(UserRole.Admin)(route, state))` with a fake `SessionService`; assert `true` or the `UrlTree`. Validators and utils are plain functions: test them without TestBed.
