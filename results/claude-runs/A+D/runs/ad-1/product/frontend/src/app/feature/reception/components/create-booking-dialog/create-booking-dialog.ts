import { Component, computed, input, model, output, signal } from '@angular/core';
import { outputFromObservable, toObservable } from '@angular/core/rxjs-interop';
import { FormField, applyWhenValue, form, required, submit } from '@angular/forms/signals';
import { Dialog } from 'primeng/dialog';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { DeskBookingInput, GuestKind, HotelRef } from '@shared/api/generated/api-models';
import {
  EMAIL_MESSAGES,
  LAST_NAME_MESSAGES,
  NAME_MESSAGES,
} from '@shared/models/form-messages.constants';
import { ChoiceOption } from '@shared/models/stay-change.model';
import { StayLimits } from '@shared/models/stay-limits.model';
import { StayRange } from '@shared/models/stay-range.model';
import { STAY_FIELD_TEXT } from '@shared/models/stay-texts.constants';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { DialogFooter } from '@shared/ui/dialog-footer/dialog-footer';
import { CascadeStep } from '@shared/ui/cascade-step/cascade-step';
import { StayRoomSteps } from '@shared/ui/stay-room-steps/stay-room-steps';
import { TextField } from '@shared/ui/text-field/text-field';
import { applyPhoneRules } from '@shared/validators/contact.validator';
import { applyEmailRules, applyNameRules } from '@shared/validators/credentials.validator';
import { DeskRoomsQuery } from '../../models/desk-query.model';
import { CREATE_TEXT } from '../../models/reception.constants';

interface CreateModel {
  kind: GuestKind;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  hotelId: string;
  stay: StayRange | null;
  guests: number;
  roomId: string;
}

const isVisitor = (value: CreateModel): boolean => value.kind === GuestKind.Visitor;
const isCustomer = (value: CreateModel): boolean => value.kind === GuestKind.Customer;

/**
 * A booking the front desk makes (BKG-DESK-001): for a visitor — name and phone (DEF-ACC-06,
 * DEF-ACC-10) — or for a registered customer by e-mail; then the hotel (for one who serves
 * several), the guests and dates, and one of the rooms free for them. It is confirmed at once.
 */
@Component({
  selector: 'ht-create-booking-dialog',
  imports: [
    FormField,
    Dialog,
    Select,
    SelectButton,
    DialogFooter,
    CascadeStep,
    StayRoomSteps,
    TextField,
  ],
  templateUrl: './create-booking-dialog.html',
})
export class CreateBookingDialog {
  readonly visible = model(false);
  /** The hotels the receptionist serves: the hotel is asked only of one who serves several. */
  readonly hotels = input.required<readonly HotelRef[]>();
  readonly limits = input.required<StayLimits>();
  /** The free rooms the page read for the answers so far. */
  readonly rooms = input<readonly ChoiceOption[]>([]);
  readonly busy = input(false);
  readonly message = input<string | null>(null);
  readonly created = output<DeskBookingInput>();

  protected readonly text = CREATE_TEXT;
  protected readonly emailType = TextFieldType.Email;
  protected readonly kindOptions = [
    { label: CREATE_TEXT.kinds.visitor, value: GuestKind.Visitor },
    { label: CREATE_TEXT.kinds.customer, value: GuestKind.Customer },
  ];
  protected readonly model = signal<CreateModel>({
    kind: GuestKind.Visitor,
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    hotelId: '',
    stay: null,
    guests: PRODUCT_CONFIG.domain.stay.guestsMin,
    roomId: '',
  });
  protected readonly createForm = form(this.model, fields => {
    applyWhenValue(fields, isVisitor, visitor => {
      applyNameRules(visitor.firstName, NAME_MESSAGES);
      applyNameRules(visitor.lastName, LAST_NAME_MESSAGES);
      applyPhoneRules(visitor.phone, { optional: false });
    });
    applyWhenValue(fields, isCustomer, customer => {
      applyEmailRules(customer.email, EMAIL_MESSAGES);
    });
    required(fields.stay, { message: STAY_FIELD_TEXT.pickBoth });
  });
  protected readonly isVisitor = computed(() => isVisitor(this.model()));
  protected readonly severalHotels = computed(() => this.hotels().length > 1);
  protected readonly hotelOptions = computed(() =>
    this.hotels().map(hotel => ({ label: hotel.name, value: hotel.id }))
  );
  /** The only hotel of one who serves one, else the chosen one. */
  private readonly hotelId = computed(() =>
    this.severalHotels() ? this.model().hotelId : (this.hotels()[0]?.id ?? '')
  );
  protected readonly stayOpen = computed(() => Boolean(this.hotelId()));
  protected readonly roomOpen = computed(() => Boolean(this.hotelId() && this.model().stay));
  private readonly query = computed<DeskRoomsQuery | undefined>(() => {
    const { stay, guests } = this.model();
    const hotelId = this.hotelId();
    return stay && hotelId
      ? { hotelId, checkIn: stay.checkIn, checkOut: stay.checkOut, guests }
      : undefined;
  });
  /** The chosen room while the room step still offers it: an earlier change resets it. */
  private readonly roomId = computed(() => {
    const roomId = this.model().roomId;
    return this.rooms().some(room => room.value === roomId) ? roomId : '';
  });
  protected readonly ready = computed(() => Boolean(this.query() && this.roomId()));
  /** The answers so far: the page reads the free rooms for them. */
  readonly queryChange = outputFromObservable(toObservable(this.query));

  protected async save(): Promise<void> {
    await submit(this.createForm, async () => {
      const value = this.model();
      const query = this.query();
      if (!query || !this.roomId()) return undefined;
      this.created.emit({
        roomId: this.roomId(),
        checkIn: query.checkIn,
        checkOut: query.checkOut,
        guests: query.guests,
        ...(isVisitor(value)
          ? {
              visitor: {
                firstName: value.firstName.trim(),
                lastName: value.lastName.trim(),
                phone: value.phone,
              },
            }
          : { customerEmail: value.email.trim() }),
      });
      return undefined;
    });
  }
}
