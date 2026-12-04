import { describe, it, expect } from 'vitest';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { ChoiceOption } from '@shared/models/stay-change.model';
import { StayRange } from '@shared/models/stay-range.model';
import { buildStayLimits } from '@shared/utils/build-stay-limits.util';
import { STAY_CHANGE_TEXT } from '../stay-change-dialog/stay-change-dialog.constants';
import { StayRoomSteps } from './stay-room-steps';

@Component({
  imports: [StayRoomSteps],
  template: `<ht-stay-room-steps
    [stay]="steps.stay"
    [guests]="steps.guests"
    [room]="steps.roomId"
    [rooms]="rooms()"
    [limits]="limits"
    [roomOpen]="true"
  />`,
})
class StepsHost {
  readonly rooms = signal<ChoiceOption[]>([]);
  readonly limits = buildStayLimits(new Date('2027-03-01'));
  readonly steps = form(
    signal<{ stay: StayRange | null; guests: number; roomId: string }>({
      stay: null,
      guests: 2,
      roomId: '',
    })
  );
}

describe('StayRoomSteps', () => {
  it('F-07 AC-2: offers the free rooms, or says there is none @BKG-LC-002', async () => {
    await TestBed.configureTestingModule({ imports: [StepsHost] }).compileComponents();
    const fixture = TestBed.createComponent(StepsHost);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.textContent).toContain(STAY_CHANGE_TEXT.noRooms);
    fixture.componentInstance.rooms.set([{ label: 'Люкс 1', value: 'room-1' }]);
    await fixture.whenStable();
    expect(element.textContent).not.toContain(STAY_CHANGE_TEXT.noRooms);
    expect(element.textContent).toContain(STAY_CHANGE_TEXT.stay);
  });
});
