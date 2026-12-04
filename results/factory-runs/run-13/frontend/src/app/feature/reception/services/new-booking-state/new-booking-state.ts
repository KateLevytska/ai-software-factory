import { HttpStatusCode } from '@angular/common/http';
import { computed, inject, signal } from '@angular/core';
import { RequestState } from '@core/errors/request-state';
import type { AppError } from '@core/errors/app-error.model';
import type { DeskBookingCreate } from '@shared/api/generated/api-models';
import { ListView } from '@shared/models/list-view.enum';
import type { RoomOfferViewModel } from '@shared/models/room-offers.model';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { listChoicesView } from '@shared/utils/list-choices-view.util';
import { NEW_BOOKING_FAILURE_TEXTS, NEW_BOOKING_TEXT } from '../../models/new-booking.constants';
import type { DeskCardViewModel } from '../../models/desk.model';
import type { NewBookingRoomParams, NewBookingSubmit } from '../../models/new-booking.model';
import { DeskService } from '../desk-service/desk-service';

const NO_OFFERS: readonly RoomOfferViewModel[] = [];

/**
 * The page's new booking (UC-18, BKG-DESK-001): whether the dialog is open, the free rooms the API
 * answers for what the dialog asks (idle until it asks), and the request that creates the booking
 * with what the person sees of the result (FE-ERR-03, FE-ERR-05). A done booking closes the dialog,
 * says so in a toast and has the list read again; a room taken meanwhile (409, BKG-INV-001) says so
 * and reads the rooms again; a field the server refused stays at its field; any other failure is said
 * in the dialog. Created in the page, which binds its request to the page's life.
 */
export class NewBookingState {
  private readonly desk = inject(DeskService);
  private readonly toast = inject(ToastService);
  private readonly request = new RequestState();

  private readonly openState = signal(false);
  private readonly paramsState = signal<NewBookingRoomParams | undefined>(undefined);
  private readonly sentState = signal<DeskBookingCreate | null>(null);
  private readonly takenState = signal<string | null>(null);
  private readonly rooms = this.desk.createFreeRoomsResource(this.paramsState);

  readonly isOpen = this.openState.asReadonly();
  readonly busy = this.request.busy;
  /** What the server refused at the fields of the last request, by the API's names. */
  readonly fieldErrors = this.request.fieldErrors;
  /** The request that was sent last: the values a refusal is for. */
  readonly sent = this.sentState.asReadonly();
  /** The name of the room that was taken meanwhile; none until a creation is refused for it. */
  readonly takenRoom = this.takenState.asReadonly();
  /** A refusal that has no place of its own: not a room taken, which has its own words. */
  readonly failure = computed(() =>
    this.request.error()?.status === HttpStatusCode.Conflict ? null : this.request.message()
  );
  readonly offers = computed(() => (this.rooms.hasValue() ? this.rooms.value().items : NO_OFFERS));
  /** What the free rooms show; none while they were not asked. */
  readonly roomsView = computed<ListView | null>(() =>
    this.paramsState() ? listChoicesView(this.rooms, this.offers()) : null
  );

  constructor(private readonly created: () => void) {}

  open(): void {
    this.request.reset();
    this.sentState.set(null);
    this.takenState.set(null);
    this.openState.set(true);
  }

  /** The second button, ×, Escape or a click outside: nothing is sent, and what the dialog asked is forgotten. */
  close(): void {
    this.openState.set(false);
    this.paramsState.set(undefined);
  }

  /** The dialog asks the free rooms for another hotel, stay or guests; none means it asks nothing. A failure of the last creation that has no field is forgotten then, so it does not hide the answer for the new rooms. */
  searchRooms(params: NewBookingRoomParams | undefined): void {
    if (Object.keys(this.request.fieldErrors()).length === 0) this.request.reset();
    this.paramsState.set(params);
    if (params) this.takenState.set(null);
  }

  /** «Створити» pressed on a valid form: sends the booking. */
  send(submit: NewBookingSubmit): void {
    this.sentState.set(submit.request);
    this.request.run(this.desk.create(submit.request), {
      texts: NEW_BOOKING_FAILURE_TEXTS,
      done: card => this.finish(card),
      failed: error => this.fail(error, submit),
    });
  }

  private finish(card: DeskCardViewModel): void {
    this.close();
    this.toast.showSuccess(NEW_BOOKING_TEXT.createdTitle, {
      detail: NEW_BOOKING_TEXT.created(card.guestName),
    });
    this.created();
  }

  private fail(error: AppError, submit: NewBookingSubmit): void {
    if (error.status !== HttpStatusCode.Conflict) return;
    this.takenState.set(submit.roomName);
    this.rooms.reload();
  }
}
