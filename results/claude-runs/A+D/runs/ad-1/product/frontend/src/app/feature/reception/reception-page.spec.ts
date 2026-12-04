import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { SessionService } from '@core/auth/session-service/session-service';
import { NotificationEndpoint } from '@core/notifications/notification-endpoint.enum';
import { NotificationsService } from '@core/notifications/notifications-service/notifications-service';
import { BookingStatus, DeskBooking, Role } from '@shared/api/generated/api-models';
import { ConfirmService } from '@shared/services/confirm-service/confirm-service';
import { DESK_BOOKING, buildDeskBooking } from '../../testing/desk-fixture';
import { buildSession, provideMemorySession } from '../../testing/form-fixtures';
import { DeskBookingCard } from './components/desk-booking-card/desk-booking-card';
import { DeskAction } from './models/desk-action.enum';
import {
  CREATE_TEXT,
  DESK_ACTION_TEXT,
  RECEPTION_TEXT,
  REJECT_TEXT,
} from './models/reception.constants';
import { ReceptionPage } from './reception-page';

describe('ReceptionPage', () => {
  let fixture: ComponentFixture<ReceptionPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReceptionPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideMemorySession(),
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const session = buildSession(Role.Receptionist);
    TestBed.inject(SessionService).start({
      ...session,
      user: { ...session.user, hotels: [{ id: 'hotel-1', name: 'Опера' }] },
    });
  });

  afterEach(() => http.verify());

  async function open(items: DeskBooking[] = [DESK_BOOKING]): Promise<HTMLElement> {
    fixture = TestBed.createComponent(ReceptionPage);
    TestBed.tick();
    answerList(items);
    http.expectOne('/desk/rooms').flush({ items: [] });
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  function answerList(items: DeskBooking[]): void {
    http
      .expectOne(req => req.url === '/desk/bookings')
      .flush({ items, total: items.length, page: 0, size: 12 });
  }

  function emitFromFirstCard(action: DeskAction): void {
    fixture.debugElement.query(By.directive(DeskBookingCard)).componentInstance.acted.emit(action);
  }

  it('F-08 AC-1: greets the receptionist and shows every booking of their hotels @BKG-DESK-001', async () => {
    const element = await open();
    expect(element.querySelector('h1')?.textContent).toContain('Олена Коваль');
    expect(element.textContent).toContain(RECEPTION_TEXT.found(1, null));
    expect(element.querySelectorAll('ht-desk-booking-card').length).toBe(1);
  });

  it('F-08 AC-1: says so when there are no bookings', async () => {
    const element = await open([]);
    expect(element.textContent).toContain(RECEPTION_TEXT.empty);
  });

  it('F-08 AC-3: confirms after asking, then reloads the list @BKG-DESK-001 @DEF-UI-14', async () => {
    const ask = vi.spyOn(TestBed.inject(ConfirmService), 'ask').mockResolvedValue(true);
    await open();
    emitFromFirstCard(DeskAction.Confirm);
    await fixture.whenStable();
    expect(ask).toHaveBeenCalledWith(
      expect.objectContaining({ accept: DESK_ACTION_TEXT[DeskAction.Confirm].label })
    );
    http
      .expectOne('/desk/bookings/booking-1/confirm')
      .flush({ ...DESK_BOOKING, status: BookingStatus.Confirmed });
    TestBed.tick();
    answerList([buildDeskBooking({ status: BookingStatus.Confirmed })]);
    await fixture.whenStable();
  });

  it('F-08 AC-3: sends nothing when the receptionist steps back', async () => {
    vi.spyOn(TestBed.inject(ConfirmService), 'ask').mockResolvedValue(false);
    await open();
    emitFromFirstCard(DeskAction.Cancel);
    await fixture.whenStable();
    http.expectNone('/desk/bookings/booking-1/cancel');
  });

  it('F-08 AC-3: a state changed meanwhile is explained @BKG-LC-001', async () => {
    vi.spyOn(TestBed.inject(ConfirmService), 'ask').mockResolvedValue(true);
    const element = await open();
    emitFromFirstCard(DeskAction.RequestCall);
    await fixture.whenStable();
    http
      .expectOne('/desk/bookings/booking-1/request-call')
      .flush({ rule: 'BKG-LC-001', status: 409 }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    expect(element.textContent).toContain(RECEPTION_TEXT.stateChanged);
  });

  it('F-08 AC-3: rejects with the reason typed in its dialog @BKG-DESK-001', async () => {
    await open();
    emitFromFirstCard(DeskAction.Reject);
    await fixture.whenStable();
    expect(document.body.textContent).toContain(REJECT_TEXT.reason);
    const reason = document.querySelector<HTMLTextAreaElement>('#reject-reason');
    if (!reason) throw new Error('no reason field');
    reason.value = 'Номер на ремонті';
    reason.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    document.querySelector('.p-dialog form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    const request = http.expectOne('/desk/bookings/booking-1/reject');
    expect(request.request.body).toEqual({ reason: 'Номер на ремонті' });
    request.flush({ ...DESK_BOOKING, status: BookingStatus.Rejected });
    TestBed.tick();
    answerList([]);
    await fixture.whenStable();
  });

  it('F-08 AC-5: opens the booking a notification names @BKG-NTF-001', async () => {
    fixture = TestBed.createComponent(ReceptionPage);
    fixture.componentRef.setInput('booking', 'booking-1');
    TestBed.tick();
    answerList([]);
    http.expectOne('/desk/rooms').flush({ items: [] });
    http.expectOne('/desk/bookings/booking-1').flush(DESK_BOOKING);
    await fixture.whenStable();
    expect(document.querySelector('.p-dialog')?.textContent).toContain('Іван Петренко');
  });

  it('F-08 AC-5: a new notification reloads the list @BKG-NTF-001', async () => {
    await open();
    TestBed.inject(NotificationsService).refreshCount().subscribe();
    http.expectOne(NotificationEndpoint.UnreadCount).flush({ count: 2 });
    TestBed.tick();
    answerList([DESK_BOOKING, buildDeskBooking({ id: 'booking-2' })]);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('ht-desk-booking-card').length).toBe(2);
  });

  it('F-08 AC-4: opens the new booking dialog @BKG-DESK-001', async () => {
    const element = await open();
    [...element.querySelectorAll('button')]
      .find(button => button.textContent?.trim() === RECEPTION_TEXT.create)
      ?.click();
    await fixture.whenStable();
    expect(document.body.textContent).toContain(CREATE_TEXT.whom);
  });
});
