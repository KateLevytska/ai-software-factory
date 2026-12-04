import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SessionService } from '@core/auth/session-service/session-service';
import { BookingStatus, Role } from '@shared/api/generated/api-models';
import { DESK_BOOKING } from '../../../../testing/desk-fixture';
import { buildSession, provideMemorySession } from '../../../../testing/form-fixtures';
import { DeskAction } from '../../models/desk-action.enum';
import { NO_DESK_FILTER } from '../../models/desk-filter.model';
import { DeskBoardService } from './desk-board-service';

const OFFER = {
  roomId: 'room-2',
  hotelId: 'hotel-1',
  name: 'Люкс 2',
  category: 'Люкс',
  totalPrice: '3000.00',
  currency: 'UAH',
};

describe('DeskBoardService', () => {
  let board: DeskBoardService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideMemorySession(),
        DeskBoardService,
      ],
    });
    const session = buildSession(Role.Receptionist);
    TestBed.inject(SessionService).start({
      ...session,
      user: {
        ...session.user,
        hotels: [
          { id: 'hotel-1', name: 'Опера' },
          { id: 'hotel-2', name: 'Ліс' },
        ],
      },
    });
    board = TestBed.inject(DeskBoardService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function answerList(total: number, withRooms = false): Promise<void> {
    TestBed.tick();
    http
      .expectOne(req => req.url === '/desk/bookings')
      .flush({ items: [DESK_BOOKING], total, page: 0, size: 12 });
    if (withRooms) http.expectOne('/desk/rooms').flush({ items: [] });
    await TestBed.inject(ApplicationRef).whenStable();
  }

  it('F-08 AC-1: shows every booking first, then the filtered ones from the first page @BKG-DESK-001', async () => {
    TestBed.tick();
    const first = http.expectOne(req => req.url === '/desk/bookings');
    expect(first.request.params.has('checkIn')).toBe(false);
    first.flush({ items: [DESK_BOOKING], total: 30, page: 0, size: 12 });
    http.expectOne('/desk/rooms').flush({ items: [] });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(board.cards()[0].hotel).toBe('Опера');
    expect(board.pageCount()).toBe(3);
    board.choosePage(2);
    TestBed.tick();
    expect(http.expectOne(req => req.params.get('page') === '2').request.url).toBe(
      '/desk/bookings'
    );
    board.applyFilter({ ...NO_DESK_FILTER, statuses: [BookingStatus.NeedsCall] });
    expect(board.currentPage()).toBe(0);
    await answerList(1);
    expect(board.total()).toBe(1);
  });

  it('F-08 AC-4: reads the free rooms of a new booking and of a change as choices @BKG-DESK-001', async () => {
    await answerList(1, true);
    board.askCreateRooms({
      hotelId: 'hotel-1',
      checkIn: '2027-03-10',
      checkOut: '2027-03-12',
      guests: 2,
    });
    board.askChangeRooms('booking-1', {
      city: '',
      hotelId: 'hotel-1',
      checkIn: '2027-03-10',
      checkOut: '2027-03-12',
      guests: 2,
    });
    TestBed.tick();
    http.expectOne(req => req.url === '/desk/room-options').flush({ items: [OFFER] });
    http
      .expectOne(req => req.url === '/desk/bookings/booking-1/room-options')
      .flush({ items: [OFFER] });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(board.createChoices()[0].value).toBe('room-2');
    expect(board.changeChoices()[0].label).toContain('Люкс 2');
  });

  it('F-08 AC-3: sends a decision to its own path', async () => {
    await answerList(1, true);
    board.decide(DeskAction.Confirm, 'b-1').subscribe();
    board.decide(DeskAction.RequestCall, 'b-1').subscribe();
    board.decide(DeskAction.Cancel, 'b-1').subscribe();
    for (const path of ['confirm', 'request-call', 'cancel'])
      http.expectOne(`/desk/bookings/b-1/${path}`).flush(DESK_BOOKING);
  });
});
