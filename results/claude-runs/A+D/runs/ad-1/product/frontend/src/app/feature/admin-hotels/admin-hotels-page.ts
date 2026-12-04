import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { RequestState } from '@core/errors/request-state';
import { AppRoute } from '@core/routing/app-route.enum';
import { AdminHotel } from '@shared/api/generated/api-models';
import { DELETE_TEXT } from '@shared/models/delete-texts.constants';
import { LoadStatus } from '@shared/models/load-status.enum';
import { AdminHotelService } from '@shared/services/admin-hotel-service/admin-hotel-service';
import { ConfirmService } from '@shared/services/confirm-service/confirm-service';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { AlertMessage } from '@shared/ui/alert-message/alert-message';
import { MediaCard } from '@shared/ui/media-card/media-card';
import { chooseResourceStatus } from '@shared/utils/choose-resource-status.util';
import { readResourceValue } from '@shared/utils/read-resource-value.util';
import { ADMIN_HOTELS_TEXT } from './models/admin-hotels.constants';
import { buildRouteCommands } from '@core/routing/build-route-commands.util';

/**
 * The admin's hotels (BKG-RES-003): each with its cover, place, stars and rooms, a link to its page
 * and Delete, which asks first and is refused while bookings not yet over keep the hotel.
 */
@Component({
  selector: 'ht-admin-hotels-page',
  imports: [RouterLink, ButtonDirective, AlertMessage, MediaCard],
  templateUrl: './admin-hotels-page.html',
})
export class AdminHotelsPage {
  private readonly hotels = inject(AdminHotelService);
  private readonly confirmations = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly text = ADMIN_HOTELS_TEXT;
  protected readonly loadStatus = LoadStatus;
  protected readonly addLink = buildRouteCommands(AppRoute.AdminHotelNew);
  protected readonly list = this.hotels.readHotels();
  protected readonly cards = computed(() =>
    (readResourceValue(this.list)?.items ?? []).map(hotel => ({
      hotel,
      photo: hotel.photos[0]?.url ?? null,
      place: `${hotel.city}, ${hotel.country}`,
      facts: `${ADMIN_HOTELS_TEXT.stars(hotel.stars)} · ${ADMIN_HOTELS_TEXT.rooms(hotel.roomCount)}`,
      link: buildRouteCommands(AppRoute.AdminHotels, hotel.id),
    }))
  );
  protected readonly status = computed(() => chooseResourceStatus(this.list, !this.cards().length));
  protected readonly deleteWord = DELETE_TEXT.accept;
  protected readonly request = new RequestState();

  protected async deleteHotel(hotel: AdminHotel): Promise<void> {
    const sure = await this.confirmations.ask({
      header: DELETE_TEXT.hotelHeader,
      message: DELETE_TEXT.message,
      accept: DELETE_TEXT.accept,
      reject: DELETE_TEXT.reject,
      danger: true,
    });
    if (!sure) return;
    this.request.run(this.hotels.deleteHotel(hotel.id), {
      texts: DELETE_TEXT.failures,
      done: () => {
        this.toast.showSuccess(DELETE_TEXT.hotelDeleted);
        this.list.reload();
      },
    });
  }
}
