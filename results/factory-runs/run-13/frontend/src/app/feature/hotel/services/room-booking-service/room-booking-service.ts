import { HttpStatusCode } from '@angular/common/http';
import { Service, computed, inject, signal } from '@angular/core';
import type { Params } from '@angular/router';
import { tap } from 'rxjs';
import { buildReturnQuery } from '@core/auth/build-return-query.util';
import { SessionService } from '@core/auth/session-service/session-service';
import { UserRole } from '@core/auth/user-role.enum';
import type { AppError } from '@core/errors/app-error.model';
import { describeRequestFailure } from '@core/errors/describe-request-failure.util';
import { RequestState } from '@core/errors/request-state';
import { toAppError } from '@core/errors/to-app-error';
import { ProfileService } from '@shared/services/profile-service/profile-service';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { describeFieldRefusals } from '@shared/validators/describe-field-refusals.util';
import { BookingField } from '../../models/booking-field.enum';
import { BookingStep } from '../../models/booking-step.enum';
import { BOOKING_FAILURE_TEXTS } from '../../models/room-booking.constants';
import type { RoomSelection } from '../../models/rooms.model';
import { BookingsService } from '../bookings-service/bookings-service';

/**
 * What a person does with a room's dialog (UC-3, UC-7): the room they opened, the step the dialog
 * says now and the booking request. A visitor is asked to sign in, a customer whose account has no
 * phone is asked for it once (the API keeps it), a receptionist and an admin are not offered the
 * booking (BKG-AUTH-001). One request at a time: a second press while it runs sends nothing. The page
 * provides it, so it lives and dies with the page (FE-STATE-03).
 */
@Service()
export class RoomBookingService {
  private readonly session = inject(SessionService);
  private readonly bookings = inject(BookingsService);
  private readonly chosen = signal<RoomSelection | null>(null);
  private readonly stepState = signal<BookingStep>(BookingStep.Room);
  private readonly sentPhone = signal<string | null>(null);
  private readonly phoneGiven = signal(false);
  private readonly returnQueryState = signal<Params>({});
  private readonly failureState = signal<string | null>(null);
  private reloadRooms = (): void => undefined;
  private readonly isCustomer = computed(() => this.session.user()?.role === UserRole.Customer);
  /** The account's phone, read once a customer opens a room; a visitor and the staff read nothing. */
  private readonly profile = inject(ProfileService).createProfileResource(
    computed(() => this.isCustomer() && this.chosen() !== null)
  );

  readonly selection = this.chosen.asReadonly();
  readonly step = this.stepState.asReadonly();
  /** The query that brings a visitor back to this hotel, stay and guests after signing in or registering. */
  readonly returnQuery = this.returnQueryState.asReadonly();
  readonly request = new RequestState();
  /** What a failed booking says, in the app's own words; none before a failure. */
  readonly failure = this.failureState.asReadonly();
  readonly isOpen = computed(() => this.chosen() !== null);
  /** Everyone but a receptionist and an admin may book: they only see the room. */
  readonly canBook = computed(() => !this.session.isSignedIn() || this.isCustomer());
  /** What the API refused at the phone, with the app's own words (DEF-FLD-09). */
  readonly phoneRefusals = computed(() =>
    describeFieldRefusals(
      this.request.error(),
      this.sentPhone() === null ? null : { [BookingField.Phone]: this.sentPhone() ?? '' },
      { [BookingField.Phone]: AccountErrorKind.PhoneFormat }
    )
  );

  /** The person opened a room found for `stay` and `guests`. */
  choose(selection: RoomSelection): void {
    this.sentPhone.set(null);
    this.chosen.set(selection);
    this.stepState.set(this.canBook() ? BookingStep.Room : BookingStep.Details);
  }

  /** Closing never books. */
  close(): void {
    this.chosen.set(null);
  }

  /** «Назад» of the phone question returns to the room. */
  returnToRoom(): void {
    this.stepState.set(BookingStep.Room);
  }

  /**
   * «Забронювати» of the room: sign in first (`returnUrl` is the page a visitor comes back to), then
   * the phone if the account has none, then the request.
   */
  book(returnUrl: string): void {
    if (!this.session.isSignedIn()) {
      this.returnQueryState.set(buildReturnQuery(returnUrl));
      this.stepState.set(BookingStep.SignIn);
    } else if (this.isPhoneMissing()) {
      this.stepState.set(BookingStep.Phone);
    } else {
      this.send(undefined);
    }
  }

  /** The phone the customer gave: it goes with the booking. */
  bookWithPhone(phone: string): void {
    this.send(phone);
  }

  /** «Повторити» after a failed request: the same booking again. */
  retry(): void {
    this.send(this.sentPhone() ?? undefined);
  }

  /** The page says what to do when the free rooms are no longer what it listed: a room was booked, by someone else or by this person. */
  onRoomsOutdated(reload: () => void): void {
    this.reloadRooms = reload;
  }

  /** The profile has been read and has no phone: the API would refuse the booking, so ask first. */
  private isPhoneMissing(): boolean {
    return (
      this.isCustomer() &&
      !this.phoneGiven() &&
      this.profile.hasValue() &&
      this.profile.value().phone === null
    );
  }

  private send(phone: string | undefined): void {
    const selection = this.chosen();
    if (selection === null) return;
    this.sentPhone.set(phone ?? null);
    this.failureState.set(null);
    this.request.run(
      this.bookings
        .create(selection, phone)
        .pipe(tap({ error: (error: unknown) => this.show(toAppError(error)) })),
      {
        texts: BOOKING_FAILURE_TEXTS,
        done: () => {
          this.phoneGiven.set(this.phoneGiven() || phone !== undefined);
          this.stepState.set(BookingStep.Booked);
          this.reloadRooms();
        },
      }
    );
  }

  /**
   * A room taken meanwhile and a refused phone have their own places. Any other failure is said in the
   * app's own words by the rule the API named, else by the status (FE-ERR-05) — also when the API named
   * fields too, which `RequestState` would leave without a message. A refusal of the search itself (422)
   * is not asked again: the person changes the search.
   */
  private show(error: AppError): void {
    if (error.status === HttpStatusCode.Conflict) {
      this.stepState.set(BookingStep.Taken);
      this.reloadRooms();
    } else if (Object.hasOwn(error.fieldErrors, BookingField.Phone)) {
      this.stepState.set(BookingStep.Phone);
    } else {
      this.failureState.set(describeRequestFailure(error, BOOKING_FAILURE_TEXTS));
      const refused = error.status === HttpStatusCode.UnprocessableEntity;
      this.stepState.set(refused ? BookingStep.Refused : BookingStep.Failed);
    }
  }
}
