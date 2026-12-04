import { describe, it, expect } from 'vitest';
import { GuestKind } from '@shared/api/generated/api-models';
import { DESK_BOOKING, buildDeskBooking } from '../../../testing/desk-fixture';
import { DeskAction } from '../models/desk-action.enum';
import { DESK_CARD_TEXT } from '../models/reception.constants';
import { buildDeskCard } from './build-desk-card.util';

describe('buildDeskCard', () => {
  it('F-08 AC-2: says a visitor with the phone on its own line, the room, guests and nights @BKG-DESK-001', () => {
    const card = buildDeskCard(DESK_BOOKING, false);
    expect(card.guest).toBe(DESK_CARD_TEXT.visitor('Іван Петренко'));
    expect(card.phone).toBe('+380671234567');
    expect(card.phoneHref).toBe('tel:+380671234567');
    expect(card.heading).toContain('3 ночі');
    expect(card.room).toBe('Стандарт 101 · Стандарт');
    expect(card.guests).toBe('2 гості');
    expect(card.hotel).toBeNull();
    expect(card.actions.map(action => action.action)).toEqual([DeskAction.Confirm]);
    expect(card.actions[0]).toMatchObject({ outlined: false, danger: false });
  });

  it('F-08 AC-2: says a customer without a phone, and the hotel for one serving several @BKG-DESK-001', () => {
    const card = buildDeskCard(
      buildDeskBooking({
        guest: { kind: GuestKind.Customer, firstName: 'Катерина', lastName: 'Коваль', phone: null },
      }),
      true
    );
    expect(card.guest).toBe(DESK_CARD_TEXT.customer('Катерина Коваль'));
    expect(card.phone).toBeNull();
    expect(card.hotel).toBe('Опера');
  });
});
