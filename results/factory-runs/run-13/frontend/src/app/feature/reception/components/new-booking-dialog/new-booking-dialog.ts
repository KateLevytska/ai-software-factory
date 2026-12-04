import {
  Component,
  LOCALE_ID,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  untracked,
} from '@angular/core';
import { FormField, disabled, form, validate } from '@angular/forms/signals';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { GuestKind, type DeskBookingCreate } from '@shared/api/generated/api-models';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { CHANGE_FIELD_BY_PARAM } from '@shared/models/change-form.constants';
import { GUEST_WORDS } from '@shared/models/guest-words.constants';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { ListView } from '@shared/models/list-view.enum';
import type { RoomOfferViewModel } from '@shared/models/room-offers.model';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { Alert } from '@shared/ui/alert/alert';
import { Button } from '@shared/ui/button/button';
import { DateRangeField } from '@shared/ui/date-range-field/date-range-field';
import { Dialog } from '@shared/ui/dialog/dialog';
import { NameFields } from '@shared/ui/name-fields/name-fields';
import { NewBookingForm } from '@shared/ui/new-booking-form/new-booking-form';
import { SegmentedField } from '@shared/ui/segmented-field/segmented-field';
import { SelectField } from '@shared/ui/select-field/select-field';
import { StaySummary } from '@shared/ui/stay-summary/stay-summary';
import { StepperField } from '@shared/ui/stepper-field/stepper-field';
import { TextField } from '@shared/ui/text-field/text-field';
import { buildChangeSummary } from '@shared/utils/build-change-summary.util';
import { findStayBounds } from '@shared/utils/find-stay-bounds.util';
import { findZoneToday } from '@shared/utils/find-zone-today.util';
import { listFailedFields } from '@shared/utils/list-failed-fields.util';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import { applySearchRules } from '@shared/validators/search-rules.validator';
import { NEW_BOOKING_TEXT } from '../../models/new-booking.constants';
import { NewBookingNotice } from '../../models/new-booking-notice.enum';
import type {
  DeskHotelOption,
  NewBookingFormModel,
  NewBookingRoomParams,
  NewBookingSubmit,
} from '../../models/new-booking.model';
import { applyGuestRules } from '../../utils/apply-guest-rules.util';
import { buildAppliedSearch } from '../../utils/build-applied-search.util';
import { buildNewBookingSubmit } from '../../utils/build-new-booking-submit.util';
import { buildFreeRoomParams } from '../../utils/build-free-room-params.util';
import { describeNewBookingRefusals } from '../../utils/describe-new-booking-refusals.util';
import { findNewBookingNotice } from '../../utils/find-new-booking-notice.util';
import { isSameRoomParams } from '../../utils/is-same-room-params.util';
import { listRoomOptions } from '../../utils/list-room-options.util';

const HOTEL_REQUIRED = 'hotel-required';
const ROOM_REQUIRED = 'room-required';

/**
 * The dialog «Нове бронювання» (`ht-dialog`, UC-18, BKG-DESK-001): who the booking is for (a visitor's
 * name and phone, or a customer's e-mail), the hotel (asked only of one who serves several), the
 * dates and guests, and one of the rooms the API answers as free. The dates follow the hotel's own
 * day (BKG-INV-004) and the booking window (BKG-INV-003); the rooms are asked, through `searched`,
 * only once they are valid. «Створити» is enabled only while every field is valid and a room is chosen
 * (DEF-FLD-10) and emits `submitted`; the request is the page's. A room taken meanwhile empties the
 * choice and the rooms are offered again. Closing it (the second button, ×, Escape, a click outside)
 * emits `closed`.
 */
@Component({
  selector: 'ht-new-booking-dialog',
  imports: [
    Alert,
    Button,
    DateRangeField,
    Dialog,
    FormField,
    NameFields,
    NewBookingForm,
    SegmentedField,
    SelectField,
    StaySummary,
    StepperField,
    TextField,
  ],
  templateUrl: './new-booking-dialog.html',
  host: { class: 'contents' },
})
export class NewBookingDialog {
  /** The hotels the receptionist serves; with one, it is the booking's hotel and is not asked. */
  readonly hotels = input.required<readonly DeskHotelOption[]>();
  readonly serveSeveral = input(false);
  /** The rooms free for the last search, in the API's order, and what they show; none while not asked. */
  readonly offers = input.required<readonly RoomOfferViewModel[]>();
  readonly roomsView = input<ListView | null>(null);
  /** The request runs: the action is busy and the dialog cannot be closed. */
  readonly busy = input(false);
  /** What the server refused at the fields of the request that was sent, and that request. */
  readonly fieldErrors = input<Readonly<Record<string, string>>>({});
  readonly sent = input<DeskBookingCreate | null>(null);
  readonly takenRoom = input<string | null>(null);
  readonly failure = input<string | null>(null);
  readonly searched = output<NewBookingRoomParams | undefined>();
  readonly submitted = output<NewBookingSubmit>();
  readonly closed = output();

  private readonly locale = inject(LOCALE_ID);
  private readonly now = new Date();
  protected readonly text = NEW_BOOKING_TEXT;
  protected readonly accountText = ACCOUNT_FIELD_TEXT;
  protected readonly kinds = GuestKind;
  protected readonly notices = NewBookingNotice;
  protected readonly fieldTypes = TextFieldType;
  protected readonly guestWords = GUEST_WORDS;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly primary = ButtonVariant.Primary;
  protected readonly info = AlertVariant.Info;

  /** The fields; a room that is no longer offered (taken, or other dates) is no longer chosen. */
  protected readonly model = linkedSignal<readonly RoomOfferViewModel[], NewBookingFormModel>({
    source: this.offers,
    computation: (offers, previous) => {
      const current = previous?.value ?? {
        kind: GuestKind.Visitor,
        hotelId: null,
        firstName: '',
        lastName: '',
        phone: '',
        email: '',
        stay: null,
        guests: PRODUCT_CONFIG.domain.stay.guestsMin,
        roomId: null,
      };
      return offers.some(offer => offer.id === current.roomId)
        ? current
        : { ...current, roomId: null };
    },
  });

  /** The booking's hotel: the one the receptionist serves, or the one chosen among several. */
  private readonly hotelId = computed(() =>
    this.serveSeveral() ? this.model().hotelId : (this.hotels()[0]?.value ?? null)
  );
  private readonly hotel = computed(() =>
    this.hotels().find(item => item.value === this.hotelId())
  );
  /** «Today» is the hotel's own day (BKG-INV-004). */
  private readonly today = computed(() => findZoneToday(this.now, this.hotel()?.timeZone));
  protected readonly bounds = computed(() => findStayBounds(this.today()));
  private readonly refusals = computed(() =>
    describeNewBookingRefusals(this.fieldErrors(), this.sent())
  );

  protected readonly newForm = form(this.model, path => {
    validate(path.hotelId, ({ value }) =>
      this.serveSeveral() && value() === null
        ? { kind: HOTEL_REQUIRED, message: NEW_BOOKING_TEXT.hotelRequired }
        : null
    );
    applyGuestRules(path, () => this.refusals());
    applySearchRules(path, {
      today: () => this.today(),
      failed: () => listFailedFields(this.fieldErrors(), CHANGE_FIELD_BY_PARAM),
      applied: () => buildAppliedSearch(this.sent()),
    });
    disabled(path.roomId, () => this.offers().length === 0);
    validate(path.roomId, ({ value }) =>
      value() === null ? { kind: ROOM_REQUIRED, message: NEW_BOOKING_TEXT.roomRequired } : null
    );
  });

  protected readonly isVisitor = computed(() => this.model().kind === GuestKind.Visitor);
  protected readonly roomOptions = computed(() => listRoomOptions(this.offers()));
  protected readonly hotelName = computed(() => this.hotel()?.label ?? '');
  protected readonly noticeKind = computed(() =>
    findNewBookingNotice({
      takenRoom: this.takenRoom(),
      failure: this.failure(),
      roomsView: this.roomsView(),
    })
  );
  /** The price of the chosen room for the stay, once there is one. */
  protected readonly summary = computed(() => {
    const { roomId, stay, guests } = this.model();
    const offer = this.offers().find(item => item.id === roomId);
    return offer && stay ? buildChangeSummary({ offer, stay, guests, locale: this.locale }) : null;
  });
  /** «Створити» is enabled only while every field is valid and a room is chosen (DEF-FLD-10). */
  protected readonly canCreate = computed(
    () => !this.newForm().invalid() && this.model().roomId !== null
  );
  /** The rooms are asked only when the hotel, the stay and the guests are valid; an equal search is not asked again. */
  private readonly roomParams = computed(
    () =>
      buildFreeRoomParams({
        hotelId: this.hotelId(),
        stay: this.model().stay,
        guests: this.model().guests,
        valid: !this.newForm.stay().invalid() && !this.newForm.guests().invalid(),
      }),
    { equal: isSameRoomParams }
  );

  constructor() {
    effect(() => {
      const params = this.roomParams();
      untracked(() => this.searched.emit(params));
    });
  }

  /** «Створити»: marks every field touched, so an invalid form shows its errors, and hands over only a valid booking. */
  protected create(): void {
    void submitValidForm(this.newForm, () => {
      const offer = this.offers().find(item => item.id === this.model().roomId);
      const submit = buildNewBookingSubmit(this.model(), offer);
      if (submit) this.submitted.emit(submit);
    });
  }

  /** The second button, ×, Escape and a click outside close the dialog; while the request runs it offers none of them. */
  protected close(open: boolean): void {
    if (!open) this.closed.emit();
  }
}
