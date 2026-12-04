import { HttpStatusCode } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Router } from '@angular/router';
import { RuleId } from '@core/config/rule-id.enum';
import type { LeaveGuarded } from '@core/routing/leave-guarded.model';
import { AppRoute } from '@core/routing/app-route.enum';
import { buildRouteUrl } from '@core/routing/build-route-url.util';
import type { AdminHotel } from '@shared/api/generated/api-models';
import { FormView } from '@shared/models/form-view.enum';
import { RecordFormState } from '@shared/services/record-form-state/record-form-state';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { FormPage } from '@shared/ui/form-page/form-page';
import { findFormView } from '@shared/utils/find-form-view.util';
import { PhotosQueue } from '@shared/ui/photos-queue/photos-queue';
import { HotelForm } from './components/hotel-form/hotel-form';
import { ADMIN_HOTEL_FORM_TEXT } from './models/admin-hotel-form.constants';
import { HOTEL_FORM_TEXT } from './models/hotel-form.constants';
import { EMPTY_HOTEL_FORM, type HotelFormModel } from './models/hotel-form.model';
import { HotelFormsService } from './services/hotel-forms-service/hotel-forms-service';
import { describeHotelRefusals } from './utils/describe-hotel-refusals.util';
import { isSameHotelForm } from './utils/is-same-hotel-form.util';
import { toHotelFormModel } from './utils/to-hotel-form-model.util';
import { toHotelSave } from './utils/to-hotel-save.util';

/**
 * The hotel's form page (`/admin/hotels/new` and `/admin/hotels/:hotelId`, UC-19, BKG-RES-003): an
 * admin fills a hotel with its photos and receptionists and saves it all at once. A hotel's form
 * opens with its values; a 404 and a failed read have their own states; the server's refusals show
 * at their fields. Leaving with unsaved changes asks first and staying keeps the values (AC-5).
 */
@Component({
  selector: 'ht-admin-hotel-form-page',
  imports: [FormPage, HotelForm, PhotosQueue],
  templateUrl: './admin-hotel-form-page.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class AdminHotelFormPage implements LeaveGuarded {
  /** The hotel's id from the address; none: a new hotel. */
  readonly hotelId = input<string>();

  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly service = inject(HotelFormsService);
  protected readonly text = ADMIN_HOTEL_FORM_TEXT;
  protected readonly views = FormView;
  protected readonly listLink = [buildRouteUrl(AppRoute.AdminHotels)];

  private readonly hotel = this.service.createHotelResource(this.hotelId);
  protected readonly receptionists = this.service.createReceptionistsResource();
  /** The hotel's stored photos in order; none for a new hotel. */
  private readonly storedPhotos = computed(() =>
    this.hotel.hasValue() ? this.hotel.value().photos : []
  );
  /** The receptionists to choose from; none while they are read or when the read failed (the form then says so). */
  protected readonly receptionistOptions = computed(() =>
    this.receptionists.hasValue() ? this.receptionists.value() : []
  );
  protected readonly receptionistsFailed = computed(
    () => !this.receptionists.isLoading() && this.receptionists.error() !== undefined
  );

  /** What the form opened with: the hotel's values, or an empty form. */
  private readonly initial = computed(() =>
    this.hotel.hasValue() ? toHotelFormModel(this.hotel.value()) : EMPTY_HOTEL_FORM
  );
  protected readonly model = linkedSignal<HotelFormModel>(() => this.initial());
  /** The photos, the save with the server's refusals, and the question before leaving with unsaved changes. */
  protected readonly form = new RecordFormState({
    storedPhotos: this.storedPhotos,
    initial: this.initial,
    model: this.model,
    isSame: isSameHotelForm,
    describeRefusals: describeHotelRefusals,
    failureText: HOTEL_FORM_TEXT.errorHint,
  });

  protected readonly view = computed(() =>
    findFormView({
      creating: this.hotelId() === undefined,
      parentGone: false,
      loading: this.hotel.isLoading(),
      error: this.hotel.error(),
      hasValue: this.hotel.hasValue(),
    })
  );
  protected readonly title = computed(() =>
    this.hotelId() === undefined ? ADMIN_HOTEL_FORM_TEXT.newTitle : ADMIN_HOTEL_FORM_TEXT.editTitle
  );
  protected readonly lead = computed(() =>
    this.hotelId() === undefined ? ADMIN_HOTEL_FORM_TEXT.newLead : this.initial().name
  );
  protected readonly leaveQuestion = computed(() =>
    this.hotelId() === undefined
      ? ADMIN_HOTEL_FORM_TEXT.leaveNew
      : ADMIN_HOTEL_FORM_TEXT.leave(this.initial().name)
  );
  confirmLeave(): boolean | Promise<boolean> {
    return this.form.confirmLeave();
  }

  protected retry(): void {
    this.hotel.reload();
  }

  protected save(values: HotelFormModel): void {
    this.form.markSent(values);
    const body = toHotelSave(values, this.form.photos.photoIds());
    const id = this.hotelId();
    this.form.saving.run(
      id === undefined ? this.service.create(body) : this.service.update(id, body),
      {
        texts: {
          byRule: { [RuleId.BkgRes003]: HOTEL_FORM_TEXT.errorHint },
          byStatus: { [HttpStatusCode.NotFound]: ADMIN_HOTEL_FORM_TEXT.gone },
          fallback: HOTEL_FORM_TEXT.errorHint,
        },
        done: hotel => this.finish(hotel),
      }
    );
  }

  private finish(hotel: AdminHotel): void {
    this.form.markSaved();
    this.toast.showSuccess(ADMIN_HOTEL_FORM_TEXT.savedTitle, {
      detail: ADMIN_HOTEL_FORM_TEXT.saved(hotel.name),
    });
    void this.router.navigate(this.listLink);
  }
}
