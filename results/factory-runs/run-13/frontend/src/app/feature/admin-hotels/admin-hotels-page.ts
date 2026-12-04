import { HttpStatusCode } from '@angular/common/http';
import { Component, LOCALE_ID, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { RuleId } from '@core/config/rule-id.enum';
import { AppRoute } from '@core/routing/app-route.enum';
import { buildRouteUrl } from '@core/routing/build-route-url.util';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { ConfirmDialogVariant } from '@shared/models/confirm-dialog-variant.enum';
import { HOTEL_WORDS } from '@shared/models/hotel-words.constants';
import { ListView } from '@shared/models/list-view.enum';
import { RemovalQuestion } from '@shared/services/removal-question/removal-question';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { AdminPage } from '@shared/ui/admin-page/admin-page';
import { AdminListStates } from '@shared/ui/admin-list-states/admin-list-states';
import { AdminList } from '@shared/ui/admin-list/admin-list';
import { AdminRow } from '@shared/ui/admin-row/admin-row';
import { Button } from '@shared/ui/button/button';
import { ConfirmDialog } from '@shared/ui/confirm-dialog/confirm-dialog';
import { Icon } from '@shared/ui/icon/icon';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { Pager } from '@shared/ui/pager/pager';
import { PhotoPlace } from '@shared/ui/photo/photo';
import { findListView } from '@shared/utils/find-list-view.util';
import { findPluralNoun } from '@shared/utils/find-plural-noun.util';
import { ADMIN_HOTELS_TEXT } from './models/admin-hotels.constants';
import type { AdminHotelRowViewModel } from './models/admin-hotels.model';
import { AdminHotelsService } from './services/admin-hotels-service/admin-hotels-service';
import { readPageNumber } from './utils/read-page-number.util';

/**
 * The admin's list of hotels (`/admin/hotels`, UC-19, BKG-RES-003): the hotels by name in pages, with
 * the ways to add one, change one, open its rooms and delete it — there is no archive. A deletion asks
 * first; a hotel with a booking not yet over answers 409 and stays. The page number is the URL's
 * `page`. Only an admin reaches the page: the route's guard leads anyone else to their own area.
 */
@Component({
  selector: 'ht-admin-hotels-page',
  imports: [
    AdminListStates,
    AdminPage,
    AdminList,
    AdminRow,
    Button,
    ConfirmDialog,
    Icon,
    LinkButton,
    Pager,
    PhotoPlace,
  ],
  templateUrl: './admin-hotels-page.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class AdminHotelsPage {
  /** The page of the list, as the URL's query hands it over (`withComponentInputBinding`). */
  readonly page = input<string>();

  private readonly router = inject(Router);
  private readonly locale = inject(LOCALE_ID);
  private readonly toast = inject(ToastService);
  protected readonly text = ADMIN_HOTELS_TEXT;
  protected readonly views = ListView;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly danger = ButtonVariant.Danger;
  protected readonly dangerDialog = ConfirmDialogVariant.Danger;
  private readonly listLink = [buildRouteUrl(AppRoute.AdminHotels)];
  protected readonly newLink = [buildRouteUrl(AppRoute.AdminHotelNew)];

  protected readonly currentPage = computed(() => readPageNumber(this.page()));
  private readonly service = inject(AdminHotelsService);
  private readonly hotels = this.service.listResource(this.currentPage);
  /** The answer, once there is one: a failed request has none, and reading it would throw. */
  protected readonly list = computed(() =>
    this.hotels.hasValue() ? this.hotels.value() : undefined
  );
  protected readonly view = computed(() =>
    findListView({
      loading: this.hotels.isLoading(),
      failed: this.hotels.error() !== undefined,
      total: this.list()?.total,
    })
  );
  protected readonly countText = computed(() => {
    const total = this.list()?.total ?? 0;
    return `${total} ${findPluralNoun(HOTEL_WORDS, total, this.locale)}`;
  });

  /** The question before a deletion and its request: a refused one says why in a toast (DEF-UI-14). */
  protected readonly removal = new RemovalQuestion<AdminHotelRowViewModel>({
    refusedTitle: ADMIN_HOTELS_TEXT.refusedTitle,
    gone: () => this.hotels.reload(),
  });

  protected confirmRemoval(): void {
    this.removal.confirm(
      hotel => this.service.remove(hotel.id),
      hotel => {
        const refused = ADMIN_HOTELS_TEXT.refused(hotel.name);
        return {
          byRule: { [RuleId.BkgRes003]: refused },
          byStatus: {
            [HttpStatusCode.Conflict]: refused,
            [HttpStatusCode.NotFound]: ADMIN_HOTELS_TEXT.gone(hotel.name),
          },
          fallback: ADMIN_HOTELS_TEXT.deleteFailed,
        };
      },
      hotel => this.finishRemoval(hotel)
    );
  }

  protected openPage(page: number): void {
    void this.router.navigate(this.listLink, { queryParams: { page } });
  }

  protected retry(): void {
    this.hotels.reload();
  }

  private finishRemoval(hotel: AdminHotelRowViewModel): void {
    this.toast.showSuccess(ADMIN_HOTELS_TEXT.deletedTitle, {
      detail: ADMIN_HOTELS_TEXT.deleted(hotel.name),
    });
    const wasLastOfPage = this.list()?.items.length === 1 && this.currentPage() > 1;
    if (wasLastOfPage) this.openPage(this.currentPage() - 1);
    else this.hotels.reload();
  }
}
