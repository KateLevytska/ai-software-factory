import { HttpStatusCode } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Router } from '@angular/router';
import { RuleId } from '@core/config/rule-id.enum';
import { toAppError } from '@core/errors/to-app-error';
import { AppRoute } from '@core/routing/app-route.enum';
import { buildRouteLink } from '@core/routing/build-route-link.util';
import { buildRouteUrl } from '@core/routing/build-route-url.util';
import type { LeaveGuarded } from '@core/routing/leave-guarded.model';
import type { AdminRoom, RoomSave } from '@shared/api/generated/api-models';
import type { Observable } from 'rxjs';
import { FormView } from '@shared/models/form-view.enum';
import { HotelNameService } from '@shared/services/hotel-name-service/hotel-name-service';
import { RecordFormState } from '@shared/services/record-form-state/record-form-state';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { FormPage } from '@shared/ui/form-page/form-page';
import { findFormView } from '@shared/utils/find-form-view.util';
import { PhotosQueue } from '@shared/ui/photos-queue/photos-queue';
import { RoomForm } from './components/room-form/room-form';
import { ADMIN_ROOM_FORM_TEXT } from './models/admin-room-form.constants';
import { ROOM_FORM_TEXT } from './models/room-form.constants';
import { EMPTY_ROOM_FORM, type RoomFormModel } from './models/room-form.model';
import { RoomFormsService } from './services/room-forms-service/room-forms-service';
import { describeRoomRefusals } from './utils/describe-room-refusals.util';
import { isSameRoomForm } from './utils/is-same-room-form.util';
import { toRoomFormModel } from './utils/to-room-form-model.util';
import { toRoomSave } from './utils/to-room-save.util';

/**
 * The room's form page (`/admin/hotels/:hotelId/rooms/new` and `/admin/rooms/:roomId`, UC-20,
 * BKG-RES-003): an admin fills a room with its photos and saves it all at once. A room's form opens
 * with its values; a 404 and a failed read have their own states; the server's refusals show at their
 * fields. Leaving with unsaved changes asks first and staying keeps the values (AC-3).
 */
@Component({
  selector: 'ht-admin-room-form-page',
  imports: [FormPage, PhotosQueue, RoomForm],
  templateUrl: './admin-room-form-page.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class AdminRoomFormPage implements LeaveGuarded {
  /** The hotel's id from the address of a new room; none: the room already has one. */
  readonly hotelId = input<string>();
  /** The room's id from the address; none: a new room. */
  readonly roomId = input<string>();

  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly service = inject(RoomFormsService);
  protected readonly text = ADMIN_ROOM_FORM_TEXT;
  protected readonly views = FormView;

  private readonly room = this.service.createRoomResource(this.roomId);
  /** The hotel the room belongs to: the address names it for a new room, the room itself for an existing one. */
  private readonly ownerId = computed(
    () => this.hotelId() ?? (this.room.hasValue() ? this.room.value().hotelId : undefined)
  );
  private readonly hotelName = inject(HotelNameService).createNameResource(this.ownerId);
  private readonly hotelNotFound = computed(
    () =>
      this.hotelName.error() !== undefined &&
      toAppError(this.hotelName.error()).status === HttpStatusCode.NotFound
  );
  /** A new room of a hotel that is gone: the hotel's own not-found words, not the room's. */
  private readonly newRoomOfMissingHotel = computed(
    () => this.roomId() === undefined && this.hotelNotFound()
  );
  protected readonly notFoundTitle = computed(() =>
    this.newRoomOfMissingHotel()
      ? ADMIN_ROOM_FORM_TEXT.hotelNotFoundTitle
      : ADMIN_ROOM_FORM_TEXT.notFoundTitle
  );
  protected readonly notFoundHint = computed(() =>
    this.newRoomOfMissingHotel()
      ? ADMIN_ROOM_FORM_TEXT.hotelNotFoundHint
      : ADMIN_ROOM_FORM_TEXT.notFoundHint
  );
  /** The hotel's rooms: where «Назад», a saved room and «До списку» lead; the hotels' list when there is no hotel. */
  protected readonly listLink = computed(() => {
    const hotelId = this.ownerId();
    return hotelId === undefined || this.newRoomOfMissingHotel()
      ? [buildRouteUrl(AppRoute.AdminHotels)]
      : buildRouteLink(AppRoute.AdminHotelRooms, { hotelId });
  });
  private readonly storedPhotos = computed(() =>
    this.room.hasValue() ? this.room.value().photos : []
  );

  /** What the form opened with: the room's values, or an empty form. */
  private readonly initial = computed(() =>
    this.room.hasValue() ? toRoomFormModel(this.room.value()) : EMPTY_ROOM_FORM
  );
  protected readonly model = linkedSignal<RoomFormModel>(() => this.initial());
  /** The photos, the save with the server's refusals, and the question before leaving with unsaved changes. */
  protected readonly form = new RecordFormState({
    failureText: ROOM_FORM_TEXT.errorHint,
    describeRefusals: describeRoomRefusals,
    isSame: isSameRoomForm,
    model: this.model,
    initial: this.initial,
    storedPhotos: this.storedPhotos,
  });

  protected readonly view = computed(() =>
    findFormView({
      creating: this.roomId() === undefined,
      parentGone: this.hotelNotFound(),
      loading: this.room.isLoading(),
      error: this.room.error(),
      hasValue: this.room.hasValue(),
    })
  );
  protected readonly title = computed(() =>
    this.roomId() === undefined ? ADMIN_ROOM_FORM_TEXT.newTitle : ADMIN_ROOM_FORM_TEXT.editTitle
  );
  private readonly hotelLead = computed(() =>
    this.hotelName.hasValue() ? this.hotelName.value() : ''
  );
  protected readonly lead = computed(() =>
    this.roomId() === undefined ? this.hotelLead() : `${this.initial().name} · ${this.hotelLead()}`
  );
  protected readonly leaveQuestion = computed(() =>
    this.roomId() === undefined
      ? ADMIN_ROOM_FORM_TEXT.leaveNew
      : ADMIN_ROOM_FORM_TEXT.leave(this.initial().name)
  );
  protected retry(): void {
    this.room.reload();
  }

  confirmLeave(): boolean | Promise<boolean> {
    return this.form.confirmLeave();
  }

  protected save(values: RoomFormModel): void {
    this.form.markSent(values);
    const body = toRoomSave(values, this.form.photos.photoIds());
    const request = this.send(body);
    if (request === null) return;
    this.form.saving.run(request, {
      texts: {
        byRule: { [RuleId.BkgRes003]: ROOM_FORM_TEXT.errorHint },
        byStatus: { [HttpStatusCode.NotFound]: ADMIN_ROOM_FORM_TEXT.gone },
        fallback: ROOM_FORM_TEXT.errorHint,
      },
      done: room => this.finish(room),
    });
  }

  /** Saves a room that exists or adds one to the hotel the address names; none while there is neither. */
  private send(body: RoomSave): Observable<AdminRoom> | null {
    const id = this.roomId();
    if (id !== undefined) return this.service.update(id, body);
    const hotelId = this.hotelId();
    return hotelId === undefined ? null : this.service.create(hotelId, body);
  }

  private finish(room: AdminRoom): void {
    this.form.markSaved();
    this.toast.showSuccess(ADMIN_ROOM_FORM_TEXT.savedTitle, {
      detail: ADMIN_ROOM_FORM_TEXT.saved(room.name, this.hotelLead()),
    });
    void this.router.navigate(this.listLink());
  }
}
