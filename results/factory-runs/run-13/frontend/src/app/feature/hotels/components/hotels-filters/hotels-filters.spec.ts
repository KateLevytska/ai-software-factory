import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Amenity } from '@shared/api/generated/api-models';
import { EMPTY_PRICE_RANGE, type PriceRange } from '@shared/models/price-range.model';
import { PRICE_FILTER_TEXT } from '@shared/ui/price-filter/price-filter.constants';
import { HOTELS_TEXT } from '../../models/hotels.constants';
import { HotelsFilters } from './hotels-filters';

describe('HotelsFilters', () => {
  let fixture: ComponentFixture<HotelsFilters>;
  let element: HTMLElement;

  const findReset = (): HTMLButtonElement | undefined =>
    [...element.querySelectorAll('button')].find(
      button => button.textContent?.trim() === HOTELS_TEXT.reset
    );

  async function show(price: PriceRange, amenities: string[], refused = false): Promise<void> {
    fixture.componentRef.setInput('price', price);
    fixture.componentRef.setInput('amenities', amenities);
    fixture.componentRef.setInput('priceRefused', refused);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HotelsFilters] }).compileComponents();
    fixture = TestBed.createComponent(HotelsFilters);
    element = fixture.nativeElement as HTMLElement;
  });

  it('F-19 AC-5: shows «Скинути» only while a price or an amenity is chosen', async () => {
    await show(EMPTY_PRICE_RANGE, []);
    expect(findReset()).toBeUndefined();
    await show({ from: 100, to: null }, []);
    expect(findReset()).toBeDefined();
    await show(EMPTY_PRICE_RANGE, [Amenity.Spa]);
    expect(findReset()).toBeDefined();
  });

  it('F-19 AC-5: asks the page to reset when «Скинути» is pressed', async () => {
    let requested = 0;
    fixture.componentInstance.resetRequested.subscribe(() => requested++);
    await show({ from: 100, to: null }, []);
    findReset()?.click();
    expect(requested).toBe(1);
  });

  it('F-19 AC-4: draws a price the API refused at its filter, with the reason, and keeps «Скинути» to clear it', async () => {
    await show({ from: 900, to: 100 }, [], true);
    expect(element.querySelector('[aria-invalid="true"]')).not.toBeNull();
    expect(element.querySelector('ht-price-filter [role="alert"]')?.textContent?.trim()).toBe(
      PRICE_FILTER_TEXT.wrong
    );
    expect(findReset()).toBeDefined();
  });
});
