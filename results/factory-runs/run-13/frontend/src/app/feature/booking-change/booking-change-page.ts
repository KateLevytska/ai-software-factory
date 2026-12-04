import { HttpStatusCode } from '@angular/common/http';
import { Component, LOCALE_ID, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { Router } from '@angular/router';
import type { AppError } from '@core/errors/app-error.model';
import { RequestState } from '@core/errors/request-state';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { GUEST_WORDS } from '@shared/models/guest-words.constants';
import type { RoomOfferViewModel } from '@shared/models/room-offers.model';
import { StepVariant } from '@shared/models/step-variant.enum';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { AccountFrame } from '@shared/ui/account-frame/account-frame';
import { Alert } from '@shared/ui/alert/alert';
import { Button } from '@shared/ui/button/button';
import { CascadeForm } from '@shared/ui/cascade-form/cascade-form';
import { ConfirmDialog } from '@shared/ui/confirm-dialog/confirm-dialog';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { PageHead } from '@shared/ui/page-head/page-head';
import { Preloader } from '@shared/ui/preloader/preloader';
import { StaySummary } from '@shared/ui/stay-summary/stay-summary';
import { StepperField } from '@shared/ui/stepper-field/stepper-field';
import { findStayBounds } from '@shared/utils/find-stay-bounds.util';
import { findZoneToday } from '@shared/utils/find-zone-today.util';
import { formatGuests } from '@shared/utils/format-guests.util';
import { formatStayRange } from '@shared/utils/format-stay-range.util';
import { listFailedFields } from '@shared/utils/list-failed-fields.util';
import { applySearchRules } from '@shared/validators/search-rules.validator';
import { BOOKING_CHANGE_TEXT, CHANGE_STEP_TEXT } from './models/booking-change.constants';
import {
  CHANGE_FIELD_BY_PARAM,
  EMPTY_CHANGE_START,
  EMPTY_STAY_FORM,
} from '@shared/models/change-form.constants';
import type {
  ChoiceViewModel,
  StayFormModel,
  StepSource,
} from '@shared/models/booking-change.model';
import { ChangeStep } from '@shared/models/change-step.enum';
import { ChangeRefusal } from './models/change-refusal.enum';
import { ChangeView } from './models/change-view.enum';
import { findChangeRefusal } from './utils/find-change-refusal.util';
import { findChangeView } from './utils/find-change-view.util';
import { ListView } from '@shared/models/list-view.enum';
import { ChangeChoice } from './components/change-choice/change-choice';
import { ChangeRooms } from './components/change-rooms/change-rooms';
import { ChangeUnavailable } from './components/change-unavailable/change-unavailable';
import { ChangeStepView } from './components/change-step/change-step';
import { CHANGE_FLOW } from '@shared/models/change-flow.constants';
import { PinnedStep } from './components/pinned-step/pinned-step';
import { BookingChangeService } from './services/booking-change-service/booking-change-service';
import { buildChangeRequest } from './utils/build-change-request.util';
import { buildChangeSummary } from '@shared/utils/build-change-summary.util';
import { listChoicesView } from '@shared/utils/list-choices-view.util';
import { listStepVariants } from './utils/list-step-variants.util';
import { pickStepValue } from './utils/pick-step-value.util';

/**
 * The change form of the customer's booking (`/profile/bookings/:bookingId/change`, UC-9,
 * BKG-LC-002): it opens filled with the booking's values; city, guests and dates, hotel and room open
 * in turn, each offering only what the API answers for the steps before it, and a changed earlier
 * step clears the later ones. «Змінити» asks first; a taken room shows the rooms again, a closed
 * window reads the booking again (FE-SPLIT-01).
 */
@Component({
  selector: 'ht-booking-change-page',
  imports: [
    AccountFrame,
    Alert,
    Button,
    CascadeForm,
    ChangeChoice,
    ChangeRooms,
    ChangeStepView,
    ChangeUnavailable,
    ConfirmDialog,
    DateRangeField,
    FormField,
    LinkButton,
    PageHead,
    PinnedStep,
    Preloader,
    StaySummary,
    StepperField,
  ],
  templateUrl: './booking-change-page.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class BookingChangePage {
  /** The booking, from the address's path (`withComponentInputBinding`). */
  readonly bookingId = input.required<string>();

  private readonly router = inject(Router);
  private readonly locale = inject(LOCALE_ID);
  private readonly toast = inject(ToastService);
  private readonly service = inject(BookingChangeService);
  private readonly flow = inject(CHANGE_FLOW);
  private readonly now = new Date();

  protected readonly text = BOOKING_CHANGE_TEXT;
  protected readonly steps = ChangeStep;
  protected readonly stepText = CHANGE_STEP_TEXT;
  protected readonly chooses = this.flow.chooses;
  protected readonly flowText = this.flow.text;
  protected readonly stayWords = this.flow.stepText[ChangeStep.Stay];
  protected readonly roomWords = this.flow.stepText[ChangeStep.Room];
  /** The hotel is fixed at the front desk, so the room is the third step there, not the fourth. */
  protected readonly roomNumber = ChangeStep.Room + (this.flow.chooses ? 1 : 0);
  protected readonly views = ChangeView;
  protected readonly listViews = ListView;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly info = AlertVariant.Info;
  protected readonly guestWords = GUEST_WORDS;
  protected readonly backLink = this.flow.backLink;
  protected readonly changing = new RequestState();
  protected readonly confirmOpen = signal(false);
  /** The name of the room that was taken meanwhile (BKG-INV-001); none until a change is refused for it. */
  protected readonly taken = signal<string | null>(null);

  protected readonly booking = this.flow.createBookingResource(this.bookingId);
  protected readonly cities = this.service.createCitiesResource(this.flow.chooses);
  private readonly windowRefused = signal(false);
  private readonly reopened = signal<ChangeStep | null>(null);
  private readonly sent = signal<StayFormModel>(EMPTY_STAY_FORM);
  protected readonly start = computed(() =>
    this.booking.hasValue() ? this.booking.value() : EMPTY_CHANGE_START
  );

  protected readonly view = computed(() =>
    findChangeView({
      windowRefused: this.windowRefused(),
      loading: this.booking.isLoading(),
      error: this.booking.error(),
      loaded: this.booking.hasValue(),
      canChange: this.start().canChange,
    })
  );

  // The steps' values: each starts with the booking's own and is cleared when one before it changes (BKG-LC-002).
  protected readonly city = linkedSignal(() => this.start().city);
  protected readonly stayModel = linkedSignal<StepSource, StayFormModel>({
    source: () => ({ start: this.start(), key: this.city() ?? '' }),
    computation: pickStepValue(start => start.stayForm, EMPTY_STAY_FORM),
  });
  private readonly stayKey = computed(() => {
    const { stay, guests } = this.stayModel();
    return [this.city() ?? '', stay?.checkIn ?? '', stay?.checkOut ?? '', guests].join('|');
  });
  protected readonly hotel = linkedSignal<StepSource, ChoiceViewModel | null>({
    source: () => ({ start: this.start(), key: this.flow.chooses ? this.stayKey() : '' }),
    computation: pickStepValue(start => start.hotel, null),
  });
  protected readonly room = linkedSignal<StepSource, ChoiceViewModel | null>({
    source: () => ({ start: this.start(), key: `${this.stayKey()}|${this.hotel()?.id ?? ''}` }),
    computation: pickStepValue(start => start.room, null),
  });

  /** «Today» is the booking hotel's own day (BKG-INV-004). */
  private readonly today = computed(() => findZoneToday(this.now, this.start().timeZone));
  protected readonly bounds = computed(() => findStayBounds(this.today()));
  protected readonly stayForm = form(this.stayModel, path =>
    applySearchRules(path, {
      today: () => this.today(),
      failed: () => listFailedFields(this.changing.fieldErrors(), CHANGE_FIELD_BY_PARAM),
      applied: () => this.sent(),
    })
  );
  private readonly stayReady = computed(
    () => this.stayModel().stay !== null && !this.stayForm().invalid()
  );
  private readonly done = computed(() => [
    this.city() !== null,
    this.stayReady(),
    this.hotel() !== null,
    this.room() !== null,
  ]);
  protected readonly stepVariants = computed(() => listStepVariants(this.done(), this.reopened()));

  protected readonly hotelChoices = this.service.createHotelsResource(
    this.bookingId,
    computed(() => {
      const city = this.city();
      const { stay, guests } = this.stayModel();
      const open = this.stepVariants()[ChangeStep.Hotel] === StepVariant.Open;
      return this.view() === ChangeView.Form && open && city && stay && this.stayReady()
        ? { city, stay, guests }
        : undefined;
    })
  );
  protected readonly offers = this.flow.createRoomsResource(
    this.bookingId,
    computed(() => {
      const hotel = this.hotel();
      const { stay, guests } = this.stayModel();
      return this.view() === ChangeView.Form && hotel && stay && this.stayReady()
        ? { hotelId: hotel.id, stay, guests }
        : undefined;
    })
  );

  protected readonly citiesView = computed(() => listChoicesView(this.cities, this.cityOptions()));
  protected readonly cityOptions = computed(() =>
    this.cities.hasValue() ? this.cities.value() : []
  );
  protected readonly hotelOptions = computed(() =>
    this.hotelChoices.hasValue() ? this.hotelChoices.value() : []
  );
  protected readonly roomOffers = computed(() =>
    this.offers.hasValue() ? this.offers.value().items : []
  );
  protected readonly hotelsView = computed(() =>
    listChoicesView(this.hotelChoices, this.hotelOptions())
  );
  protected readonly roomsView = computed(() => listChoicesView(this.offers, this.roomOffers()));

  protected readonly stayText = computed(() => {
    const { stay, guests } = this.stayModel();
    return stay
      ? `${formatGuests(guests, this.locale)} · ${formatStayRange(stay.checkIn, stay.checkOut, this.locale)}`
      : '';
  });
  /** The new price and stay once a room is chosen: the chosen offer's own prices. */
  protected readonly summary = computed(() => {
    const offer = this.roomOffers().find(item => item.id === this.room()?.id);
    const { stay, guests } = this.stayModel();
    return offer && stay ? buildChangeSummary({ offer, stay, guests, locale: this.locale }) : null;
  });
  /** «Змінити» is enabled only once every step is done and the new price is known (DEF-FLD-10). */
  protected readonly canChange = computed(
    () => this.done().every(Boolean) && this.summary() !== null
  );
  /** A refusal that has no place of its own (a 409 has: the room step and the closed window). */
  protected readonly failureMessage = computed(() =>
    this.changing.error()?.status === HttpStatusCode.Conflict ? null : this.changing.message()
  );

  protected openStep(step: ChangeStep): void {
    this.reopened.set(step);
  }

  protected pickCity(city: string | null): void {
    this.city.set(city);
    this.reopened.set(null);
  }

  protected pickHotel(hotelId: string | null): void {
    const option = this.hotelOptions().find(item => item.value === hotelId);
    this.hotel.set(option ? { id: option.value, name: option.label } : null);
    this.reopened.set(null);
  }

  protected pickRoom(offer: RoomOfferViewModel): void {
    this.room.set({ id: offer.id, name: offer.name });
    this.taken.set(null);
    this.reopened.set(null);
  }

  /** «Змінити»: asks first; nothing is sent until the question is confirmed. */
  protected askChange(): void {
    this.confirmOpen.set(true);
  }

  protected change(): void {
    const room = this.room();
    const { stay, guests } = this.stayModel();
    if (!room || !stay) return;
    this.sent.set(this.stayModel());
    this.changing.run(
      this.flow.change(this.bookingId(), buildChangeRequest(room.id, stay, guests)),
      {
        texts: { fallback: BOOKING_CHANGE_TEXT.saveFailed },
        done: () => {
          this.confirmOpen.set(false);
          this.toast.showSuccess(BOOKING_CHANGE_TEXT.saved, {
            detail: this.flow.text.savedHint,
          });
          void this.router.navigate(this.backLink);
        },
        failed: error => this.handleRefusal(error),
      }
    );
  }

  /** The closed window: the booking is read again; a room taken meanwhile: the rooms are offered again. */
  private handleRefusal(error: AppError): void {
    this.confirmOpen.set(false);
    const refusal = findChangeRefusal(error);
    if (refusal === ChangeRefusal.WindowClosed) {
      this.windowRefused.set(true);
      this.booking.reload();
    }
    if (refusal === ChangeRefusal.RoomTaken) {
      this.taken.set(this.room()?.name ?? null);
      this.room.set(null);
      this.offers.reload();
    }
  }
}
