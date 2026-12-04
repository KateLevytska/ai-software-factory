import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { HttpStatusCode } from '@angular/common/http';
import { ButtonDirective } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { RuleId } from '@core/config/rule-id.enum';
import { RequestState } from '@core/errors/request-state';
import { SessionService } from '@core/auth/session-service/session-service';
import { ROLE_LABELS } from '@core/layout/layout.constants';
import { NotificationsService } from '@core/notifications/notifications-service/notifications-service';
import { DeskBooking, DeskBookingInput, StayInput } from '@shared/api/generated/api-models';
import { LoadStatus } from '@shared/models/load-status.enum';
import { StayChangeModel, StayChangeQuery } from '@shared/models/stay-change.model';
import { PAGER_TEXT } from '@shared/models/stay-texts.constants';
import { ConfirmService } from '@shared/services/confirm-service/confirm-service';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { AlertMessage } from '@shared/ui/alert-message/alert-message';
import { PagePager } from '@shared/ui/page-pager/page-pager';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';
import { StayChangeDialog } from '@shared/ui/stay-change-dialog/stay-change-dialog';
import { buildStayLimits } from '@shared/utils/build-stay-limits.util';
import { chooseLoadStatus } from '@shared/utils/choose-load-status.util';
import { formatPeriod } from '@shared/utils/format-period.util';
import { CreateBookingDialog } from './components/create-booking-dialog/create-booking-dialog';
import { DeskBookingCard } from './components/desk-booking-card/desk-booking-card';
import { DeskFilters } from './components/desk-filters/desk-filters';
import { RejectDialog } from './components/reject-dialog/reject-dialog';
import { DeskAction } from './models/desk-action.enum';
import { DeskRoomsQuery } from './models/desk-query.model';
import { CREATE_TEXT, DESK_ACTION_TEXT, RECEPTION_TEXT } from './models/reception.constants';
import { DeskBoardService } from './services/desk-board-service/desk-board-service';
import { buildDeskCard } from './utils/build-desk-card.util';

const ACTION_FAILURES = {
  fallback: RECEPTION_TEXT.failedAction,
  byRule: {
    [RuleId.BkgLc001]: RECEPTION_TEXT.stateChanged,
    [RuleId.BkgLc002]: RECEPTION_TEXT.tooLate,
    [RuleId.BkgInv001]: RECEPTION_TEXT.taken,
  },
  byStatus: {
    [HttpStatusCode.NotFound]: RECEPTION_TEXT.notFound,
    [HttpStatusCode.Conflict]: RECEPTION_TEXT.stateChanged,
  },
};

const CREATE_FAILURES = {
  ...ACTION_FAILURES,
  fallback: CREATE_TEXT.failed,
};

/**
 * The front desk (pattern staff-desk, DEF-UI-08, BKG-DESK-001): the bookings of the receptionist's
 * hotels — every one until a filter is chosen — as cards with the actions their state allows, each
 * asked first; a new booking for a visitor or a customer; a notification's booking opens in a
 * dialog, and a new notification reloads the list.
 */
@Component({
  selector: 'ht-reception-page',
  imports: [
    ButtonDirective,
    Dialog,
    AlertMessage,
    PagePager,
    PhotoBackdrop,
    StayChangeDialog,
    CreateBookingDialog,
    DeskBookingCard,
    DeskFilters,
    RejectDialog,
  ],
  providers: [DeskBoardService],
  templateUrl: './reception-page.html',
})
export class ReceptionPage {
  private readonly session = inject(SessionService);
  private readonly notifications = inject(NotificationsService);
  private readonly confirmations = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  protected readonly board = inject(DeskBoardService);

  /** A booking a notification names (BKG-NTF-001): it opens in its dialog. */
  readonly booking = input<string>();

  protected readonly text = RECEPTION_TEXT;
  protected readonly changeTitle = RECEPTION_TEXT.changeTitle;
  protected readonly pagerText = PAGER_TEXT;
  protected readonly loadStatus = LoadStatus;
  protected readonly backdrop = BRAND_CONFIG.profilePhotoSrc;
  protected readonly limits = buildStayLimits(new Date());
  protected readonly skeletons = [0, 1, 2];
  protected readonly greeting = computed(() => {
    const user = this.session.user();
    const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email;
    return user ? RECEPTION_TEXT.greeting(name ?? '', ROLE_LABELS[user.role]) : '';
  });
  protected readonly found = computed(() => {
    const period = this.board.currentFilter().period;
    return RECEPTION_TEXT.found(
      this.board.total(),
      period && formatPeriod(period.checkIn, period.checkOut)
    );
  });
  protected readonly status = computed(() =>
    chooseLoadStatus({
      loading: this.board.list.isLoading(),
      failed: Boolean(this.board.list.error()),
      empty: !this.board.cards().length,
    })
  );
  protected readonly selected = signal<DeskBooking | null>(null);
  protected readonly opened = signal<DeskBooking | null>(null);
  protected readonly openedCard = computed(() => {
    const booking = this.opened();
    return booking && buildDeskCard(booking, this.board.hotels().length > 1);
  });
  protected readonly detailsOpen = signal(false);
  protected readonly rejectOpen = signal(false);
  protected readonly changeOpen = signal(false);
  protected readonly createOpen = signal(false);
  protected readonly changeDialog = computed<StayChangeModel | null>(() => {
    const booking = this.selected();
    return this.changeOpen() && booking
      ? {
          city: '',
          stay: { checkIn: booking.checkIn, checkOut: booking.checkOut },
          guests: booking.guests,
          hotelId: booking.hotelId,
          roomId: booking.roomId,
        }
      : null;
  });
  protected readonly request = new RequestState();
  protected readonly createRequest = new RequestState();
  protected readonly createMessage = computed(() =>
    this.createRequest.fieldErrors()['customerEmail']
      ? CREATE_TEXT.unknownCustomer
      : this.createRequest.message()
  );

  constructor() {
    effect(() => {
      const id = this.booking();
      if (id) untracked(() => this.openBooking(id));
    });
    let seen = this.notifications.arrivals();
    effect(() => {
      const arrivals = this.notifications.arrivals();
      if (arrivals === seen) return;
      seen = arrivals;
      untracked(() => this.board.reload());
    });
  }

  /** What each action of a card does: a decision is asked first, Reject and Change open a dialog. */
  private readonly handlers: Readonly<Record<DeskAction, (booking: DeskBooking) => void>> = {
    [DeskAction.Confirm]: booking => void this.decide(DeskAction.Confirm, booking),
    [DeskAction.RequestCall]: booking => void this.decide(DeskAction.RequestCall, booking),
    [DeskAction.Cancel]: booking => void this.decide(DeskAction.Cancel, booking),
    [DeskAction.Reject]: () => this.rejectOpen.set(true),
    [DeskAction.Change]: () => this.changeOpen.set(true),
  };

  protected handle(booking: DeskBooking, action: DeskAction): void {
    this.selected.set(booking);
    this.handlers[action](booking);
  }

  protected reject(reason: string): void {
    const booking = this.selected();
    if (!booking) return;
    this.request.run(this.board.reject(booking.id, reason), {
      texts: ACTION_FAILURES,
      done: changed => this.finish(DeskAction.Reject, changed),
    });
  }

  protected askChangeRooms(query: StayChangeQuery | undefined): void {
    const booking = this.selected();
    if (booking) this.board.askChangeRooms(booking.id, query);
  }

  protected async change(stay: StayInput): Promise<void> {
    const booking = this.selected();
    if (!booking || !(await this.ask(DeskAction.Change))) return;
    this.request.run(this.board.change(booking.id, stay), {
      texts: ACTION_FAILURES,
      done: changed => this.finish(DeskAction.Change, changed),
    });
  }

  protected askCreateRooms(query: DeskRoomsQuery | undefined): void {
    this.board.askCreateRooms(query);
  }

  protected create(booking: DeskBookingInput): void {
    this.createRequest.run(this.board.create(booking), {
      texts: CREATE_FAILURES,
      done: () => {
        this.createOpen.set(false);
        this.toast.showSuccess(RECEPTION_TEXT.created);
        this.board.reload();
      },
    });
  }

  private async decide(action: DeskAction, booking: DeskBooking): Promise<void> {
    if (!(await this.ask(action))) return;
    this.request.run(this.board.decide(action, booking.id), {
      texts: ACTION_FAILURES,
      done: changed => this.finish(action, changed),
    });
  }

  private ask(action: DeskAction): Promise<boolean> {
    const words = DESK_ACTION_TEXT[action];
    return this.confirmations.ask({
      header: words.header,
      message: words.message,
      accept: words.label,
      reject: RECEPTION_TEXT.back,
      danger: action === DeskAction.Cancel,
    });
  }

  private openBooking(id: string): void {
    this.request.run(this.board.read(id), {
      texts: ACTION_FAILURES,
      done: booking => {
        this.opened.set(booking);
        this.detailsOpen.set(true);
      },
    });
  }

  private finish(action: DeskAction, changed: DeskBooking): void {
    this.rejectOpen.set(false);
    this.changeOpen.set(false);
    if (this.opened()?.id === changed.id) this.opened.set(changed);
    this.toast.showSuccess(RECEPTION_TEXT.done[action]);
    this.board.reload();
  }
}
