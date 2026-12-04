import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { RequestState } from '@core/errors/request-state';
import { AppRoute } from '@core/routing/app-route.enum';
import { HoldsUnsavedChanges } from '@core/routing/unsaved-changes.guard';
import { AdminRoom, RoomInput } from '@shared/api/generated/api-models';
import { DELETE_TEXT } from '@shared/models/delete-texts.constants';
import { LoadStatus } from '@shared/models/load-status.enum';
import { AdminHotelService } from '@shared/services/admin-hotel-service/admin-hotel-service';
import { ConfirmService } from '@shared/services/confirm-service/confirm-service';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { AlertMessage } from '@shared/ui/alert-message/alert-message';
import { Icon } from '@shared/ui/icon/icon';
import { PhotoListEditor } from '@shared/ui/photo-list-editor/photo-list-editor';
import { chooseLoadStatus } from '@shared/utils/choose-load-status.util';
import { readResourceValue } from '@shared/utils/read-resource-value.util';
import { HotelForm } from './components/hotel-form/hotel-form';
import { RoomFormDialog } from './components/room-form-dialog/room-form-dialog';
import { RoomList } from './components/room-list/room-list';
import { HotelFormValue } from './models/hotel-form-value.model';
import { ADMIN_HOTEL_TEXT, HOTEL_FORM_TEXT, ROOM_FORM_TEXT } from './models/admin-hotel.constants';
import { PhotoDraftsService } from './services/photo-drafts-service/photo-drafts-service';
import { buildHotelFormValue } from './utils/build-hotel-form-value.util';
import { toHotelInput } from './utils/to-hotel-input.util';
import { describeFieldErrors } from './utils/describe-field-errors.util';
import { listTimeZones } from './utils/list-time-zones.util';
import { toReceptionistChoices } from './utils/to-receptionist-choices.util';
import { buildRouteCommands } from '@core/routing/build-route-commands.util';

/** The zone this browser lives in: a new hotel starts in it. */
const OWN_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * A hotel's admin page (BKG-RES-003): its fields and photos saved by one Save, then its rooms, each
 * changed in a dialog with its own photos; deleting a room asks first. A new hotel gets its rooms
 * once saved. Leaving with changes asks first (`unsavedChangesGuard`).
 */
@Component({
  selector: 'ht-admin-hotel-page',
  imports: [
    RouterLink,
    ButtonDirective,
    AlertMessage,
    Icon,
    PhotoListEditor,
    HotelForm,
    RoomFormDialog,
    RoomList,
  ],
  providers: [PhotoDraftsService],
  templateUrl: './admin-hotel-page.html',
})
export class AdminHotelPage implements HoldsUnsavedChanges {
  private readonly hotels = inject(AdminHotelService);
  private readonly confirmations = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly photos = inject(PhotoDraftsService);
  private readonly destroyRef = inject(DestroyRef);

  /** The hotel's id; none on the new hotel's page. */
  readonly id = input<string>();

  private readonly form = viewChild(HotelForm);
  protected readonly text = ADMIN_HOTEL_TEXT;
  protected readonly loadStatus = LoadStatus;
  protected readonly backLink = buildRouteCommands(AppRoute.AdminHotels);
  protected readonly hotel = this.hotels.readHotel(this.id);
  protected readonly details = computed(() => readResourceValue(this.hotel));
  protected readonly roomList = this.hotels.readRooms(this.id);
  protected readonly rooms = computed(() => readResourceValue(this.roomList)?.items ?? []);
  private readonly staff = this.hotels.readStaff();
  protected readonly receptionists = computed(() =>
    toReceptionistChoices(readResourceValue(this.staff)?.items ?? [])
  );
  protected readonly status = computed(() =>
    this.id()
      ? chooseLoadStatus({
          loading: this.hotel.isLoading(),
          failed: Boolean(this.hotel.error()),
          empty: false,
        })
      : LoadStatus.Ready
  );
  protected readonly heading = computed(() => this.details()?.name ?? ADMIN_HOTEL_TEXT.newTitle);
  protected readonly formValue = computed(() =>
    buildHotelFormValue(this.details() ?? null, OWN_ZONE)
  );
  protected readonly timeZones = computed(() =>
    listTimeZones(Intl.supportedValuesOf('timeZone'), this.formValue().timeZone)
  );
  protected readonly request = new RequestState();
  protected readonly message = computed(
    () =>
      this.request.message() ??
      describeFieldErrors(this.request.fieldErrors(), HOTEL_FORM_TEXT.fields)
  );
  protected readonly roomRequest = new RequestState();
  protected readonly chosenRoom = signal<AdminRoom | null>(null);
  protected readonly roomOpen = signal(false);

  constructor() {
    effect(() => {
      const photos = this.details()?.photos ?? [];
      untracked(() => this.photos.reset(photos));
    });
  }

  /** The chosen files are sent at once; each one's progress and error show in the form. */
  protected addPhotos(files: File[]): void {
    this.photos.add(files).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  hasUnsavedChanges(): boolean {
    return Boolean(this.form()?.isDirty()) || this.photos.changed();
  }

  protected save(value: HotelFormValue): void {
    const id = this.id();
    const hotelInput = toHotelInput(value, this.photos.keys());
    const saving = id
      ? this.hotels.updateHotel(id, hotelInput)
      : this.hotels.createHotel(hotelInput);
    this.request.run(saving, {
      texts: { fallback: ADMIN_HOTEL_TEXT.saveFailed },
      done: hotel => {
        this.form()?.markSaved();
        this.photos.reset(hotel.photos);
        if (id) {
          this.toast.showSuccess(ADMIN_HOTEL_TEXT.saved);
          this.hotel.reload();
          return;
        }
        this.toast.showSuccess(ADMIN_HOTEL_TEXT.created);
        void this.router.navigate(buildRouteCommands(AppRoute.AdminHotels, hotel.id), {
          replaceUrl: true,
        });
      },
    });
  }

  protected openRoom(room: AdminRoom | null): void {
    this.chosenRoom.set(room);
    this.roomOpen.set(true);
  }

  protected saveRoom(room: RoomInput): void {
    const hotelId = this.id();
    const chosen = this.chosenRoom();
    if (!hotelId) return;
    this.roomRequest.run(
      chosen ? this.hotels.updateRoom(chosen.id, room) : this.hotels.createRoom(hotelId, room),
      {
        texts: { fallback: ROOM_FORM_TEXT.failed },
        done: () => {
          this.roomOpen.set(false);
          this.toast.showSuccess(ROOM_FORM_TEXT.saved);
          this.roomList.reload();
        },
      }
    );
  }

  protected async deleteRoom(room: AdminRoom): Promise<void> {
    const sure = await this.confirmations.ask({
      header: DELETE_TEXT.roomHeader,
      message: DELETE_TEXT.message,
      accept: DELETE_TEXT.accept,
      reject: DELETE_TEXT.reject,
      danger: true,
    });
    if (!sure) return;
    this.roomRequest.run(this.hotels.deleteRoom(room.id), {
      texts: DELETE_TEXT.failures,
      done: () => {
        this.toast.showSuccess(DELETE_TEXT.roomDeleted);
        this.roomList.reload();
      },
    });
  }
}
