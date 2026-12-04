import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BookingStatus } from '@shared/api/generated/api-models';
import { submitForm } from '../../../../testing/form-fixtures';
import { DeskFilterValue, NO_DESK_FILTER } from '../../models/desk-filter.model';
import { DESK_FILTER_TEXT } from '../../models/reception.constants';
import { DeskFilters } from './desk-filters';

const ROOMS = [
  { id: 'room-1', hotelId: 'hotel-1', name: 'Стандарт 101', category: 'Стандарт', capacity: 2 },
  { id: 'room-2', hotelId: 'hotel-2', name: 'Люкс 7', category: 'Люкс', capacity: 2 },
];

describe('DeskFilters', () => {
  let fixture: ComponentFixture<DeskFilters>;
  let changed: DeskFilterValue[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DeskFilters] }).compileComponents();
    fixture = TestBed.createComponent(DeskFilters);
    fixture.componentRef.setInput('rooms', ROOMS);
    changed = [];
    fixture.componentInstance.changed.subscribe(value => changed.push(value));
  });

  async function render(
    value: DeskFilterValue,
    hotels = [{ id: 'hotel-1', name: 'Опера' }]
  ): Promise<HTMLElement> {
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('hotels', hotels);
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  it('F-08 AC-1: asks the hotel only of one who serves several @BKG-DESK-001', async () => {
    let element = await render(NO_DESK_FILTER);
    expect(element.querySelector('#desk-hotel')).toBeNull();
    element = await render(NO_DESK_FILTER, [
      { id: 'hotel-1', name: 'Опера' },
      { id: 'hotel-2', name: 'Ліс' },
    ]);
    expect(element.textContent).toContain(DESK_FILTER_TEXT.anyHotel);
  });

  it('F-08 AC-1: applies the filter with the search trimmed and a room of another hotel dropped', async () => {
    const element = await render({
      ...NO_DESK_FILTER,
      hotelId: 'hotel-1',
      roomId: 'room-2',
      statuses: [BookingStatus.Requested],
      query: ' Петренко ',
    });
    submitForm(element);
    await fixture.whenStable();
    expect(changed).toEqual([
      {
        ...NO_DESK_FILTER,
        hotelId: 'hotel-1',
        roomId: '',
        statuses: [BookingStatus.Requested],
        query: 'Петренко',
      },
    ]);
  });

  it('F-08 AC-1: offers Reset only while something is filtered', async () => {
    let element = await render(NO_DESK_FILTER);
    expect(element.textContent).not.toContain(DESK_FILTER_TEXT.reset);
    element = await render({ ...NO_DESK_FILTER, query: 'Іван' });
    [...element.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === DESK_FILTER_TEXT.reset)
      ?.click();
    expect(changed).toEqual([NO_DESK_FILTER]);
  });
});
