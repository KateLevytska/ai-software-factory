import { describe, it, expect, beforeEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BookingStatus, DeskAction, GuestKind } from '@shared/api/generated/api-models';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import type { DeskActionRequest, DeskCardViewModel } from '../../models/desk.model';
import { buildDeskBooking } from '../../testing/build-desk-booking';
import { toDeskCard } from '../../utils/to-desk-card.util';
import { ReceptionCard } from './reception-card';

const LOCALE = PRODUCT_CONFIG.identity.locale;

describe('ReceptionCard', () => {
  let fixture: ComponentFixture<ReceptionCard>;
  let element: HTMLElement;

  const show = async (card: DeskCardViewModel, showHotel = false) => {
    fixture.componentRef.setInput('booking', card);
    fixture.componentRef.setInput('showHotel', showHotel);
    await fixture.whenStable();
  };
  const listButtons = () =>
    [...element.querySelectorAll('button')].map(button => button.textContent?.trim());

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({
      imports: [ReceptionCard],
      providers: [{ provide: LOCALE_ID, useValue: LOCALE }],
    }).compileComponents();
    fixture = TestBed.createComponent(ReceptionCard);
    element = fixture.nativeElement;
  });

  it('F-29 AC-3: shows the state first, then the period with the nights, the room, the guests, the customer and the phone on its own line @BKG-DESK-001', async () => {
    await show(toDeskCard(buildDeskBooking(), LOCALE));
    const article = element.querySelector('article') as HTMLElement;
    expect(article.firstElementChild?.textContent).toContain('Очікує підтвердження');
    expect(article.querySelector('h3')?.textContent).toMatch(/4 .+ – 6 .+ · 2 ночі/);
    const rows = [...article.querySelectorAll('ul > li')].map(row => row.textContent?.trim());
    expect(rows).toEqual(['Стандарт 101', '2 гості', 'Клієнт Олена Іваненко', '+380671234567']);
  });

  it('F-29 AC-3: a visitor is named as a visitor, and without a phone there is no phone line', async () => {
    await show(
      toDeskCard(
        buildDeskBooking({
          guest: { kind: GuestKind.Visitor, firstName: 'Марія', lastName: 'Шевченко', phone: null },
        }),
        LOCALE
      )
    );
    const rows = [...element.querySelectorAll('ul > li')].map(row => row.textContent?.trim());
    expect(rows).toEqual(['Стандарт 101', '2 гості', 'Відвідувач Марія Шевченко']);
  });

  it('F-29 AC-2: the hotel is on the card only for one who serves several', async () => {
    const card = toDeskCard(buildDeskBooking(), LOCALE);
    await show(card, false);
    expect(element.textContent).not.toContain('Forest Lodge');
    await show(card, true);
    expect(element.querySelector('ul > li')?.textContent).toContain('Forest Lodge');
  });

  it('F-29 AC-3: a booking waiting for its answer has «Підтвердити» and «Ще», each naming the guest', async () => {
    await show(toDeskCard(buildDeskBooking(), LOCALE));
    expect(listButtons()).toEqual(['Підтвердити', 'Ще']);
    const names = [...element.querySelectorAll('button')].map(button =>
      button.getAttribute('aria-label')
    );
    expect(names).toEqual(['Підтвердити: Олена Іваненко', 'Ще: інші дії, Олена Іваненко']);
  });

  it('F-29 AC-3: a confirmed booking has «Змінити» and «Скасувати» and no menu; the others have no action', async () => {
    await show(
      toDeskCard(
        buildDeskBooking({
          status: BookingStatus.Confirmed,
          actions: [DeskAction.Change, DeskAction.Cancel],
        }),
        LOCALE
      )
    );
    expect(listButtons()).toEqual(['Змінити', 'Скасувати']);
    await show(
      toDeskCard(buildDeskBooking({ status: BookingStatus.Completed, actions: [] }), LOCALE)
    );
    expect(listButtons()).toEqual([]);
  });

  it('F-29 AC-3: pressing an action reports the booking and the action', async () => {
    const requests: DeskActionRequest[] = [];
    fixture.componentInstance.actionRequested.subscribe(request => requests.push(request));
    await show(toDeskCard(buildDeskBooking({ id: 'b-7' }), LOCALE));
    (element.querySelector('button') as HTMLButtonElement).click();
    expect(requests).toEqual([{ bookingId: 'b-7', action: DeskAction.Confirm }]);
  });
});
