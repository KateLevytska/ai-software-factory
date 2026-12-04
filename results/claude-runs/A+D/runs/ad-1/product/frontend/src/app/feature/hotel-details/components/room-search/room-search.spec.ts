import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { buildStayLimits } from '@shared/utils/build-stay-limits.util';
import { submitForm } from '../../../../testing/form-fixtures';
import { RoomQuery } from '../../models/room-query.model';
import { HOTEL_DETAILS_TEXT } from '../../models/hotel-details.constants';
import { RoomSearch } from './room-search';

describe('RoomSearch', () => {
  let fixture: ComponentFixture<RoomSearch>;
  let searched: RoomQuery[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RoomSearch] }).compileComponents();
    fixture = TestBed.createComponent(RoomSearch);
    fixture.componentRef.setInput('limits', buildStayLimits(new Date('2027-03-01')));
    fixture.componentRef.setInput('categories', ['Люкс']);
    searched = [];
    fixture.componentInstance.searched.subscribe(query => searched.push(query));
  });

  function findButton(element: HTMLElement): HTMLButtonElement | undefined {
    return [...element.querySelectorAll('button')].find(
      button => button.textContent?.trim() === HOTEL_DETAILS_TEXT.find
    );
  }

  it('F-03 AC-2: searches no rooms until the stay is chosen @BKG-RES-001', async () => {
    fixture.componentRef.setInput('initial', { guests: 2 });
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(findButton(element)?.disabled).toBe(true);
    submitForm(element);
    await fixture.whenStable();
    expect(searched).toEqual([]);
  });

  it('F-03 AC-2: gives back the stay, the guests and the chosen room filters @BKG-RES-001', async () => {
    const initial: RoomQuery = {
      checkIn: '2027-03-10',
      checkOut: '2027-03-12',
      guests: 3,
      rooms: '2',
      category: 'Люкс',
    };
    fixture.componentRef.setInput('initial', initial);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(findButton(element)?.disabled).toBe(false);
    submitForm(element);
    await fixture.whenStable();
    expect(searched).toEqual([initial]);
  });
});
