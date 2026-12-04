import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { RoomsView } from '../../models/hotel-view.enum';
import { HOTEL_TEXT } from '../../models/hotel.constants';
import { ROOM_BOOKING_TEXT } from '../../models/room-booking.constants';
import type { RoomOfferViewModel } from '@shared/models/room-offers.model';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { toRoomOffers } from '@shared/utils/to-room-offers.util';
import { RoomResults } from './room-results';

const ROOMS = toRoomOffers(buildRoomPage([buildRoomOffer()]), PRODUCT_CONFIG.identity.locale).items;

describe('RoomResults', () => {
  let fixture: ComponentFixture<RoomResults>;
  let element: HTMLElement;
  const opened: RoomOfferViewModel[] = [];

  async function show(view: RoomsView, canBook = true): Promise<void> {
    fixture.componentRef.setInput('view', view);
    fixture.componentRef.setInput('rooms', ROOMS);
    fixture.componentRef.setInput('canBook', canBook);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    opened.length = 0;
    await TestBed.configureTestingModule({ imports: [RoomResults] }).compileComponents();
    fixture = TestBed.createComponent(RoomResults);
    fixture.componentInstance.opened.subscribe(room => opened.push(room));
    element = fixture.nativeElement as HTMLElement;
  });

  it('F-22 AC-1: a room card has «Забронювати», named for its room, and opens that room', async () => {
    await show(RoomsView.Loaded);

    const button = element.querySelector('ht-room-card button') as HTMLButtonElement;
    expect(button.textContent?.trim()).toBe(ROOM_BOOKING_TEXT.book);
    expect(button.getAttribute('aria-label')).toBe(`${ROOM_BOOKING_TEXT.book} ${ROOMS[0]?.name}`);
    button.click();
    expect(opened).toEqual([ROOMS[0]]);
  });

  it('F-22 AC-5: a receptionist and an admin are offered «Докладніше», never the booking @BKG-AUTH-001', async () => {
    await show(RoomsView.Loaded, false);

    const button = element.querySelector('ht-room-card button') as HTMLButtonElement;
    expect(button.textContent?.trim()).toBe(ROOM_BOOKING_TEXT.details);
    expect(element.textContent).not.toContain(ROOM_BOOKING_TEXT.book);
  });

  it('F-22 AC-4: each state says what it is, and a failed search asks again on «Повторити»', async () => {
    let retries = 0;
    fixture.componentInstance.retried.subscribe(() => retries++);

    await show(RoomsView.Empty);
    expect(element.textContent).toContain(HOTEL_TEXT.emptyTitle);
    await show(RoomsView.NoDates);
    expect(element.textContent).toContain(HOTEL_TEXT.noDatesTitle);
    await show(RoomsView.Loading);
    expect(element.querySelector('[role="status"]')?.textContent).toContain(
      HOTEL_TEXT.loadingRooms
    );
    await show(RoomsView.Error);
    (element.querySelector('button') as HTMLButtonElement).click();

    expect(element.textContent).toContain(HOTEL_TEXT.errorTitle);
    expect(retries).toBe(1);
  });
});
