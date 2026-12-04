import { HttpStatusCode } from '@angular/common/http';
import { Component, LOCALE_ID, computed, inject, input } from '@angular/core';
import { RuleId } from '@core/config/rule-id.enum';
import { toAppError } from '@core/errors/to-app-error';
import { AppRoute } from '@core/routing/app-route.enum';
import { buildRouteLink } from '@core/routing/build-route-link.util';
import { buildRouteUrl } from '@core/routing/build-route-url.util';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { ConfirmDialogVariant } from '@shared/models/confirm-dialog-variant.enum';
import { ListView } from '@shared/models/list-view.enum';
import { ROOM_WORDS } from '@shared/models/room-words.constants';
import { HotelNameService } from '@shared/services/hotel-name-service/hotel-name-service';
import { RemovalQuestion } from '@shared/services/removal-question/removal-question';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { AdminList } from '@shared/ui/admin-list/admin-list';
import { AdminListStates } from '@shared/ui/admin-list-states/admin-list-states';
import { AdminPage } from '@shared/ui/admin-page/admin-page';
import { AdminRow } from '@shared/ui/admin-row/admin-row';
import { Button } from '@shared/ui/button/button';
import { ConfirmDialog } from '@shared/ui/confirm-dialog/confirm-dialog';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { Icon } from '@shared/ui/icon/icon';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { PhotoPlace } from '@shared/ui/photo/photo';
import { findListView } from '@shared/utils/find-list-view.util';
import { formatCount } from '@shared/utils/format-count.util';
import { ADMIN_ROOMS_TEXT } from './models/admin-rooms.constants';
import type { AdminRoomRowViewModel } from './models/admin-rooms.model';
import { AdminRoomsService } from './services/admin-rooms-service/admin-rooms-service';

/**
 * The rooms of one hotel for an admin (`/admin/hotels/:hotelId/rooms`, UC-20, BKG-RES-003): the
 * rooms by name with their category, guests, area and price per night, and the ways to add, change
 * and delete one — there is no archive. A deletion asks first; a room with a booking not yet over
 * answers 409 and stays. An unknown hotel has its own state. Only an admin reaches the page.
 */
@Component({
  selector: 'ht-admin-rooms-page',
  imports: [
    AdminList,
    AdminListStates,
    AdminPage,
    AdminRow,
    Button,
    ConfirmDialog,
    EmptyState,
    Icon,
    LinkButton,
    PhotoPlace,
  ],
  templateUrl: './admin-rooms-page.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class AdminRoomsPage {
  /** The hotel's id from the address. */
  readonly hotelId = input.required<string>();

  private readonly locale = inject(LOCALE_ID);
  private readonly toast = inject(ToastService);
  private readonly service = inject(AdminRoomsService);
  protected readonly text = ADMIN_ROOMS_TEXT;
  protected readonly views = ListView;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly danger = ButtonVariant.Danger;
  protected readonly dangerDialog = ConfirmDialogVariant.Danger;
  protected readonly hotelsLink = [buildRouteUrl(AppRoute.AdminHotels)];
  protected readonly newLink = computed(() =>
    buildRouteLink(AppRoute.AdminRoomNew, { hotelId: this.hotelId() })
  );

  private readonly rooms = this.service.listResource(this.hotelId);
  private readonly hotelName = inject(HotelNameService).createNameResource(this.hotelId);
  protected readonly lead = computed(() =>
    this.hotelName.hasValue() ? this.hotelName.value() : ''
  );
  /** The answer, once there is one: a failed request has none, and reading it would throw. */
  protected readonly list = computed(() =>
    this.rooms.hasValue() ? this.rooms.value() : undefined
  );
  /** The hotel is not there (404): its own state, not a failed read to retry. */
  protected readonly notFound = computed(
    () =>
      !this.rooms.isLoading() &&
      this.rooms.error() !== undefined &&
      toAppError(this.rooms.error()).status === HttpStatusCode.NotFound
  );
  protected readonly view = computed(() =>
    findListView({
      loading: this.rooms.isLoading(),
      failed: this.rooms.error() !== undefined,
      total: this.list()?.total,
    })
  );
  protected readonly countText = computed(() =>
    formatCount(this.list()?.total ?? 0, ROOM_WORDS, this.locale)
  );
  /** The question before a deletion and its request: a refused one says why in a toast (DEF-UI-14). */
  protected readonly removal = new RemovalQuestion<AdminRoomRowViewModel>({
    refusedTitle: ADMIN_ROOMS_TEXT.refusedTitle,
    gone: () => this.rooms.reload(),
  });

  protected confirmRemoval(): void {
    this.removal.confirm(
      room => this.service.remove(room.id),
      room => {
        const refused = ADMIN_ROOMS_TEXT.refused(room.name);
        return {
          byRule: { [RuleId.BkgRes003]: refused },
          byStatus: {
            [HttpStatusCode.Conflict]: refused,
            [HttpStatusCode.NotFound]: ADMIN_ROOMS_TEXT.gone(room.name),
          },
          fallback: ADMIN_ROOMS_TEXT.deleteFailed,
        };
      },
      room => {
        this.toast.showSuccess(ADMIN_ROOMS_TEXT.deletedTitle, {
          detail: ADMIN_ROOMS_TEXT.deleted(room.name),
        });
        this.rooms.reload();
      }
    );
  }

  protected retry(): void {
    this.rooms.reload();
  }
}
