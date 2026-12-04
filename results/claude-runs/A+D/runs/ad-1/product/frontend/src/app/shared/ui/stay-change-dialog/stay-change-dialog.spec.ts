import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { StayInput } from '@shared/api/generated/api-models';
import { StayChangeQuery } from '@shared/models/stay-change.model';
import { StayChangeDialog } from './stay-change-dialog';
import { STAY_CHANGE_TEXT } from './stay-change-dialog.constants';

const INITIAL = {
  city: 'Київ',
  stay: { checkIn: '2027-03-02', checkOut: '2027-03-04' },
  guests: 2,
  hotelId: 'h-1',
  roomId: 'r-1',
};
const LIMITS = { minDate: new Date(2027, 2, 1), maxDate: new Date(2028, 2, 1) };

describe('StayChangeDialog', () => {
  it('F-07 AC-2: opens filled with the booking, asks for the choices and sends the change @BKG-LC-002', async () => {
    await TestBed.configureTestingModule({ imports: [StayChangeDialog] }).compileComponents();
    const fixture = TestBed.createComponent(StayChangeDialog);
    const queries: (StayChangeQuery | undefined)[] = [];
    const sent: StayInput[] = [];
    fixture.componentInstance.queryChange.subscribe(query => queries.push(query));
    fixture.componentInstance.submitted.subscribe(input => sent.push(input));
    fixture.componentRef.setInput('heading', 'Змінити бронювання');
    fixture.componentRef.setInput('initial', INITIAL);
    fixture.componentRef.setInput('limits', LIMITS);
    fixture.componentRef.setInput('cities', [{ label: 'Київ', value: 'Київ' }]);
    fixture.componentRef.setInput('hotels', [{ label: 'Forest', value: 'h-1' }]);
    fixture.componentRef.setInput('rooms', [{ label: '101', value: 'r-1' }]);
    fixture.componentRef.setInput('visible', true);
    await fixture.whenStable();
    expect(queries.at(-1)).toEqual({
      city: 'Київ',
      hotelId: 'h-1',
      checkIn: '2027-03-02',
      checkOut: '2027-03-04',
      guests: 2,
    });
    const save = [...document.body.querySelectorAll<HTMLButtonElement>('button')].find(button =>
      button.textContent?.includes(STAY_CHANGE_TEXT.save)
    );
    expect(save?.disabled).toBe(false);
    save?.click();
    await fixture.whenStable();
    expect(sent).toEqual([
      { roomId: 'r-1', checkIn: '2027-03-02', checkOut: '2027-03-04', guests: 2 },
    ]);
  });

  it('F-07 AC-2: a room no longer offered is no choice: the change waits for a new one', async () => {
    await TestBed.configureTestingModule({ imports: [StayChangeDialog] }).compileComponents();
    const fixture = TestBed.createComponent(StayChangeDialog);
    fixture.componentRef.setInput('heading', 'Змінити');
    fixture.componentRef.setInput('initial', INITIAL);
    fixture.componentRef.setInput('limits', LIMITS);
    fixture.componentRef.setInput('withLocation', false);
    fixture.componentRef.setInput('rooms', []);
    fixture.componentRef.setInput('visible', true);
    await fixture.whenStable();
    expect(document.body.textContent).toContain(STAY_CHANGE_TEXT.noRooms);
    const save = [...document.body.querySelectorAll<HTMLButtonElement>('button')].find(button =>
      button.textContent?.includes(STAY_CHANGE_TEXT.save)
    );
    expect(save?.disabled).toBe(true);
  });
});
