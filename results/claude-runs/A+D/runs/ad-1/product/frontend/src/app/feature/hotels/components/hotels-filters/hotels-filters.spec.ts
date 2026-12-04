import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HotelSort } from '@shared/api/generated/api-models';
import { findField } from '../../../../testing/form-fixtures';
import { HotelsFilterValue } from '../../models/hotels-params.model';
import { HOTELS_TEXT } from '../../models/hotels.constants';
import { HotelsFilters } from './hotels-filters';

describe('HotelsFilters', () => {
  let fixture: ComponentFixture<HotelsFilters>;
  let changed: HotelsFilterValue[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HotelsFilters] }).compileComponents();
    fixture = TestBed.createComponent(HotelsFilters);
    changed = [];
    fixture.componentInstance.changed.subscribe(value => changed.push(value));
  });

  async function render(filters: HotelsFilterValue): Promise<HTMLElement> {
    fixture.componentRef.setInput('filters', filters);
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  it('F-05 AC-3: applies a valid price range when a price field is left @BKG-RES-002', async () => {
    const filters = { priceMin: '100', priceMax: '500', amenities: [], sort: HotelSort.PriceAsc };
    const element = await render(filters);
    findField(element, HOTELS_TEXT.priceTo).dispatchEvent(new Event('blur'));
    expect(changed).toEqual([filters]);
  });

  it('F-05 AC-3: explains a price from above the price to and applies nothing @BKG-RES-002', async () => {
    const element = await render({
      priceMin: '900',
      priceMax: '100',
      amenities: [],
      sort: HotelSort.PopularityDesc,
    });
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(HOTELS_TEXT.priceRange);
    findField(element, HOTELS_TEXT.priceTo).dispatchEvent(new Event('blur'));
    expect(changed).toEqual([]);
  });

  it('F-05 AC-4: offers Reset only while a filter is chosen', async () => {
    let cleared = 0;
    fixture.componentInstance.cleared.subscribe(() => cleared++);
    let element = await render({ amenities: [], sort: HotelSort.PopularityDesc });
    expect(element.textContent).not.toContain(HOTELS_TEXT.reset);
    fixture.componentRef.setInput('filtered', true);
    element = await render({ amenities: [], sort: HotelSort.PopularityDesc });
    [...element.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === HOTELS_TEXT.reset)
      ?.click();
    expect(cleared).toBe(1);
  });
});
