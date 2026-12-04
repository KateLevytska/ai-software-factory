import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RoomOfferFilter } from './room-offer-filter';
import { ROOM_OFFER_LIST_TEXT, RoomOfferFilterValue } from '../../models/room-offer-list.model';
import { StayRangeError } from '@shared/models/stay-range-error.enum';
import { STAY_RULES } from '../../stay-search.config';

describe('RoomOfferFilter', () => {
  let fixture: ComponentFixture<RoomOfferFilter>;
  let applied: RoomOfferFilterValue[];

  const findField = (id: string): HTMLInputElement =>
    (fixture.nativeElement as HTMLElement).querySelector(`#${id}`)!;
  const typeInto = async (id: string, value: string, event = 'input') => {
    findField(id).value = value;
    findField(id).dispatchEvent(new Event(event));
    await fixture.whenStable();
  };
  const submitForm = async () => {
    (fixture.nativeElement as HTMLElement)
      .querySelector('form')!
      .dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RoomOfferFilter] }).compileComponents();
    fixture = TestBed.createComponent(RoomOfferFilter);
    fixture.componentRef.setInput('today', '2026-11-18');
    applied = [];
    fixture.componentInstance.applied.subscribe(value => applied.push(value));
    await fixture.whenStable();
  });

  it('S-01: emits a valid stay', async () => {
    await typeInto('room-offer-check-in', '2026-12-01');
    await typeInto('room-offer-check-out', '2026-12-04');
    await typeInto('room-offer-guests', '2');
    await submitForm();
    expect(applied).toEqual([{ checkIn: '2026-12-01', checkOut: '2026-12-04', guests: 2 }]);
  });

  it('does not search a stay without nights and explains why @BKG-INV-003', async () => {
    await typeInto('room-offer-check-in', '2026-12-01');
    await typeInto('room-offer-check-out', '2026-12-01');
    await submitForm();
    expect(applied).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain(
      ROOM_OFFER_LIST_TEXT.stayErrors[StayRangeError.CheckOutNotAfterCheckIn]
    );
  });

  it('rejects a check-in in the past (location time zone) @BKG-INV-003', async () => {
    await typeInto('room-offer-check-in', '2026-11-17');
    await typeInto('room-offer-check-out', '2026-11-19');
    await submitForm();
    expect(applied).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain(
      ROOM_OFFER_LIST_TEXT.stayErrors[StayRangeError.CheckInInPast]
    );
  });

  it('limits the party size @BKG-INV-002', async () => {
    await typeInto('room-offer-check-in', '2026-12-01');
    await typeInto('room-offer-check-out', '2026-12-02');
    // One more than the product allows (PRODUCT_CONFIG.domain.stay.guestsMax), never a number of its own.
    await typeInto('room-offer-guests', String(STAY_RULES.maxGuests + 1));
    await submitForm();
    expect(applied).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain(ROOM_OFFER_LIST_TEXT.guestsRange);
  });

  it('moves check-out to the next night when check-in passes it', async () => {
    await typeInto('room-offer-check-in', '2026-12-01');
    await typeInto('room-offer-check-out', '2026-12-03');
    await typeInto('room-offer-check-in', '2026-12-05', 'input');
    findField('room-offer-check-in').dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(findField('room-offer-check-out').value).toBe('2026-12-06');
  });
});
