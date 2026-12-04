import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { buildStayLimits } from '@shared/utils/build-stay-limits.util';
import { submitForm } from '../../../../testing/form-fixtures';
import { HotelsSearchValue } from '../../models/hotels-params.model';
import { HOTELS_TEXT } from '../../models/hotels.constants';
import { HotelsSearch } from './hotels-search';

describe('HotelsSearch', () => {
  it('F-05 AC-2: offers the cities and the hotels and gives back the search as it was set @BKG-RES-002', async () => {
    await TestBed.configureTestingModule({ imports: [HotelsSearch] }).compileComponents();
    const fixture = TestBed.createComponent(HotelsSearch);
    const initial: HotelsSearchValue = {
      destination: 'city:Львів',
      checkIn: '2027-03-10',
      checkOut: '2027-03-12',
      guests: 2,
    };
    fixture.componentRef.setInput('initial', initial);
    fixture.componentRef.setInput('limits', buildStayLimits(new Date('2027-03-01')));
    fixture.componentRef.setInput('destinations', {
      cities: ['Львів'],
      hotels: [{ id: 'hotel-1', name: 'Опера', city: 'Львів' }],
    });
    const searched: HotelsSearchValue[] = [];
    fixture.componentInstance.searched.subscribe(value => searched.push(value));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.textContent).toContain(HOTELS_TEXT.find);
    submitForm(element);
    await fixture.whenStable();
    expect(searched).toEqual([initial]);
  });
});
