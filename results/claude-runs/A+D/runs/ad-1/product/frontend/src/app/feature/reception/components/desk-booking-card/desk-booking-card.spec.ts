import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BookingStatus } from '@shared/api/generated/api-models';
import { buildDeskBooking } from '../../../../testing/desk-fixture';
import { DeskAction } from '../../models/desk-action.enum';
import { DESK_ACTION_TEXT, DESK_CARD_TEXT } from '../../models/reception.constants';
import { buildDeskCard } from '../../utils/build-desk-card.util';
import { DeskBookingCard } from './desk-booking-card';

describe('DeskBookingCard', () => {
  let fixture: ComponentFixture<DeskBookingCard>;
  let acted: DeskAction[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DeskBookingCard] }).compileComponents();
    fixture = TestBed.createComponent(DeskBookingCard);
    acted = [];
    fixture.componentInstance.acted.subscribe(action => acted.push(action));
  });

  async function render(status: BookingStatus, canChange = true): Promise<HTMLElement> {
    fixture.componentRef.setInput(
      'card',
      buildDeskCard(buildDeskBooking({ status, canChange }), false)
    );
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  const findButton = (element: HTMLElement, label: string) =>
    [...element.querySelectorAll('button')].find(button => button.textContent?.trim() === label);

  it('F-08 AC-3: an awaiting booking offers Confirm and keeps Reject and Ask to call in "⋯" @BKG-DESK-001', async () => {
    const element = await render(BookingStatus.Requested);
    expect(element.textContent).toContain(DESK_CARD_TEXT.visitor('Іван Петренко'));
    expect(element.querySelector('a[href="tel:+380671234567"]')).not.toBeNull();
    findButton(element, DESK_ACTION_TEXT[DeskAction.Confirm].label)?.click();
    expect(acted).toEqual([DeskAction.Confirm]);
    expect(
      element.querySelector(`button[aria-label="${DESK_CARD_TEXT.moreActions}"]`)
    ).not.toBeNull();
    expect(findButton(element, DESK_ACTION_TEXT[DeskAction.Reject].label)).toBeUndefined();
  });

  it('F-08 AC-3: a confirmed booking offers Cancel and Change and never Reject @BKG-LC-001', async () => {
    const element = await render(BookingStatus.Confirmed);
    findButton(element, DESK_ACTION_TEXT[DeskAction.Cancel].label)?.click();
    findButton(element, DESK_ACTION_TEXT[DeskAction.Change].label)?.click();
    expect(acted).toEqual([DeskAction.Cancel, DeskAction.Change]);
    expect(element.querySelector(`button[aria-label="${DESK_CARD_TEXT.moreActions}"]`)).toBeNull();
  });

  it('F-08 AC-3: a finished booking offers nothing', async () => {
    const element = await render(BookingStatus.Completed, false);
    expect(element.querySelectorAll('button').length).toBe(0);
  });
});
