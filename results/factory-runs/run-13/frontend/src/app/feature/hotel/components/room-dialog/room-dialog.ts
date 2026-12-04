import { Component, LOCALE_ID, computed, inject, input, output, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import type { Params } from '@angular/router';
import { AppRoute } from '@core/routing/app-route.enum';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { TextFieldType } from '@shared/models/text-field-type.enum';
import { Alert } from '@shared/ui/alert/alert';
import { Button } from '@shared/ui/button/button';
import { Dialog } from '@shared/ui/dialog/dialog';
import { Icon } from '@shared/ui/icon/icon';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { RoomDetails } from '@shared/ui/room-details/room-details';
import { StaySummary } from '@shared/ui/stay-summary/stay-summary';
import { TextField } from '@shared/ui/text-field/text-field';
import { submitValidForm } from '@shared/utils/submit-valid-form.util';
import { validatePhone } from '@shared/validators/phone.validator';
import {
  validateServerRefusal,
  type ServerRefusal,
} from '@shared/validators/validate-server-refusal.validator';
import { BookingStep } from '../../models/booking-step.enum';
import {
  ROOM_BOOKING_TEXT,
  ROOM_DIALOG_SIZE,
  ROOM_DIALOG_TITLE,
} from '../../models/room-booking.constants';
import type { RoomSelection } from '../../models/rooms.model';
import { toStaySummary } from '../../utils/to-stay-summary.util';

/**
 * The room's dialog (`booking.html`, UC-3, UC-7): every photo, the facts, the stay and its price with
 * «Забронювати»; the sign-in question of a visitor, the phone question of a customer and the answer
 * (booked, taken, failed) replace its content in the same dialog. It decides nothing: the page says
 * the step and runs the booking; closing (×, Escape, a click outside, «Закрити») never books. The
 * phone is checked here before it is sent (DEF-ACC-10); the API's refusal of it shows at the field
 * until it is changed (FE-ERR-03).
 */
@Component({
  selector: 'ht-room-dialog',
  imports: [
    Alert,
    Button,
    Dialog,
    FormField,
    Icon,
    LinkButton,
    RoomDetails,
    StaySummary,
    TextField,
  ],
  templateUrl: './room-dialog.html',
  host: { class: 'contents' },
})
export class RoomDialog {
  readonly step = input.required<BookingStep>();
  readonly selection = input.required<RoomSelection>();
  /** The hotel's check-in time, shown in the stay's summary. */
  readonly checkInTime = input.required<string>();
  /** The booking request runs: «Забронювати» is busy and sends nothing twice. */
  readonly busy = input(false);
  /** What the API refused at the phone, shown at the field. */
  readonly refusals = input<Partial<Record<'phone', ServerRefusal>>>({});
  /** The words of a failed request, in the app's own text. */
  readonly failure = input<string | null>(null);
  /** The query that brings a visitor back to this hotel, stay and guests after signing in. */
  readonly returnQuery = input<Params>({});
  readonly bookRequested = output();
  readonly phoneGiven = output<string>();
  readonly backRequested = output();
  readonly retryRequested = output();
  readonly closed = output();

  private readonly locale = inject(LOCALE_ID);
  protected readonly text = ROOM_BOOKING_TEXT;
  protected readonly steps = BookingStep;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly primary = ButtonVariant.Primary;
  protected readonly infoAlert = AlertVariant.Info;
  protected readonly telType = TextFieldType.Tel;
  protected readonly loginLink = ['/', AppRoute.Login];
  protected readonly registerLink = ['/', AppRoute.Register];
  protected readonly homeLink = ['/'];
  protected readonly bookingsLink = ['/', AppRoute.Profile];
  protected readonly size = computed(() => ROOM_DIALOG_SIZE[this.step()]);
  /** The room's content is the same for a booking and for a look (`Details`): it is written once. */
  protected readonly content = computed(() =>
    this.step() === BookingStep.Details ? BookingStep.Room : this.step()
  );
  protected readonly summary = computed(() =>
    toStaySummary(this.selection(), this.checkInTime(), this.locale)
  );
  /** The room's name heads its own steps, every other step says what it asks or tells. */
  protected readonly title = computed(
    () => ROOM_DIALOG_TITLE[this.step()] ?? this.selection().room.name
  );

  protected readonly model = signal({ phone: '' });
  protected readonly phoneForm = form(this.model, path => {
    validateServerRefusal(path.phone, () => this.refusals().phone ?? null);
    validatePhone(path.phone, true);
  });

  /** `submit` marks the field touched, so a wrong phone shows its error; only a valid one goes out (DEF-FLD-10). */
  protected async submitPhone(): Promise<void> {
    await submitValidForm(this.phoneForm, () => this.phoneGiven.emit(this.model().phone.trim()));
  }
}
