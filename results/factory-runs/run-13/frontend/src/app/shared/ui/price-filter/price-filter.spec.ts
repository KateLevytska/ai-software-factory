import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Component, LOCALE_ID, signal } from '@angular/core';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { EMPTY_PRICE_RANGE, PriceRange } from '@shared/models/price-range.model';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { NumberField } from '../number-field/number-field';
import { PRICE_FILTER_TEXT } from './price-filter.constants';
import { PriceFilter } from './price-filter';

@Component({
  imports: [PriceFilter],
  template: `<ht-price-filter
    [value]="value()"
    [refused]="refused()"
    (applied)="applied.push($event)"
  />`,
})
class Host {
  readonly value = signal<PriceRange>(EMPTY_PRICE_RANGE);
  readonly refused = signal(false);
  readonly applied: PriceRange[] = [];
}

describe('PriceFilter', () => {
  let fixture: ComponentFixture<Host>;

  const readRoot = (): HTMLElement | null =>
    document.body.querySelector<HTMLElement>('[role="dialog"]');
  const readTrigger = (): HTMLButtonElement =>
    (fixture.nativeElement as HTMLElement).querySelector(
      'button[aria-haspopup]'
    ) as HTMLButtonElement;
  const findButton = (name: string): HTMLButtonElement =>
    [...(readRoot()?.querySelectorAll('button') ?? [])].find(
      button => button.textContent?.trim() === name
    ) as HTMLButtonElement;

  async function waitUntilSettled(): Promise<void> {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  async function sendRange(from: number | null, to: number | null): Promise<void> {
    const fields = fixture.debugElement.queryAll(By.directive(NumberField));
    const [fromField, toField] = fields.map(field => field.componentInstance as NumberField);
    fromField?.value.set(from);
    toField?.value.set(to);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [{ provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale }],
    }).compileComponents();
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await fixture.whenStable();
    readTrigger().click();
    await waitUntilSettled();
  });

  afterEach(() => {
    fixture.destroy();
    document.body.innerHTML = '';
  });

  it('F-19 AC-2: opens a panel of two fields from and to, and says so on its trigger', () => {
    expect(readTrigger().getAttribute('aria-expanded')).toBe('true');
    expect(readRoot()?.textContent).toContain(PRICE_FILTER_TEXT.from);
    expect(readRoot()?.textContent).toContain(PRICE_FILTER_TEXT.to);
  });

  it('F-19 AC-6: keeps the panel open with the reason when from is more than to, and applies nothing', async () => {
    await sendRange(900, 100);
    findButton(PRICE_FILTER_TEXT.apply).click();
    await waitUntilSettled();

    expect(readRoot()).not.toBeNull();
    const reasons = [...(readRoot()?.querySelectorAll('[role="alert"]') ?? [])].map(alert =>
      alert.textContent?.trim()
    );
    expect(reasons).toContain(PRICE_FILTER_TEXT.wrong);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[aria-invalid="true"]')
    ).not.toBeNull();
    expect(fixture.componentInstance.applied).toEqual([]);
  });

  it('F-19 AC-6: closes and hands over the range once it is right', async () => {
    await sendRange(100, 900);
    findButton(PRICE_FILTER_TEXT.apply).click();
    await waitUntilSettled();

    expect(fixture.componentInstance.applied).toEqual([{ from: 100, to: 900 }]);
    expect(readRoot()).toBeNull();
  });

  it('F-19 AC-2: clears the range with an empty one', async () => {
    await sendRange(100, 900);
    findButton(PRICE_FILTER_TEXT.clear).click();
    await waitUntilSettled();

    expect(fixture.componentInstance.applied).toEqual([EMPTY_PRICE_RANGE]);
  });

  it('F-19 AC-2: shows the applied range on the trigger in the product currency', async () => {
    fixture.componentInstance.value.set({ from: 1000, to: null });
    await waitUntilSettled();

    expect(readTrigger().textContent).toMatch(/від\s+1\s?000\s*₴/);
  });

  it('F-19 AC-4: draws a range the API refused in the danger look with the reason under the trigger, until the range changes', async () => {
    const trigger = readTrigger();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[aria-invalid="true"]')).toBeNull();
    expect(trigger.classList.contains('group-aria-invalid:border-danger')).toBe(true);

    fixture.componentInstance.refused.set(true);
    await fixture.whenStable();
    expect(host.querySelector('[aria-invalid="true"]')).not.toBeNull();
    expect(host.querySelector('[role="alert"]')?.textContent?.trim()).toBe(PRICE_FILTER_TEXT.wrong);

    fixture.componentInstance.refused.set(false);
    await fixture.whenStable();
    expect(host.querySelector('[aria-invalid="true"]')).toBeNull();
  });
});
