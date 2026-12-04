import { Service, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { SessionService } from '@core/auth/session-service/session-service';
import { DeskBooking, DeskBookingInput, StayInput } from '@shared/api/generated/api-models';
import { StayChangeQuery } from '@shared/models/stay-change.model';
import { readResourceValue } from '@shared/utils/read-resource-value.util';
import { toRoomChoice } from '@shared/utils/to-room-choice.util';
import { DeskAction } from '../../models/desk-action.enum';
import { DeskFilterValue, NO_DESK_FILTER } from '../../models/desk-filter.model';
import { buildDeskCard } from '../../utils/build-desk-card.util';
import { buildDeskQuery } from '../../utils/build-desk-query.util';
import { DeskChangeQuery, DeskRoomsQuery } from '../../models/desk-query.model';
import { DeskService } from '../desk-service/desk-service';

/**
 * The front desk's board (BKG-DESK-001): the filter and the page of the bookings of the staff
 * member's hotels, their cards, the rooms for the filter, the free rooms of a new booking and of a
 * change, and the actions on one booking. Provided by the page, so its reads live as long as it.
 */
@Service()
export class DeskBoardService {
  private readonly desk = inject(DeskService);
  private readonly session = inject(SessionService);
  private readonly filter = signal<DeskFilterValue>(NO_DESK_FILTER);
  private readonly page = signal(0);
  private readonly createQuery = signal<DeskRoomsQuery | undefined>(undefined);
  private readonly changeQuery = signal<DeskChangeQuery | undefined>(undefined);

  readonly currentFilter = this.filter.asReadonly();
  readonly currentPage = this.page.asReadonly();
  readonly hotels = computed(() => this.session.user()?.hotels ?? []);
  readonly list = this.desk.readBookings(
    computed(() => buildDeskQuery(this.filter(), this.page()))
  );
  private readonly answer = computed(() => readResourceValue(this.list));
  readonly total = computed(() => this.answer()?.total ?? 0);
  readonly pageCount = computed(() => Math.ceil(this.total() / PRODUCT_CONFIG.domain.pages.desk));
  readonly cards = computed(() => {
    const several = this.hotels().length > 1;
    return (this.answer()?.items ?? []).map(booking => buildDeskCard(booking, several));
  });
  private readonly roomList = this.desk.readRooms();
  readonly rooms = computed(() => readResourceValue(this.roomList)?.items ?? []);
  private readonly createOffers = this.desk.readRoomOptions(this.createQuery);
  readonly createChoices = computed(() =>
    (readResourceValue(this.createOffers)?.items ?? []).map(toRoomChoice)
  );
  private readonly changeOffers = this.desk.readChangeOptions(this.changeQuery);
  readonly changeChoices = computed(() =>
    (readResourceValue(this.changeOffers)?.items ?? []).map(toRoomChoice)
  );

  /** The filter's new answers show their bookings from the first page. */
  applyFilter(filter: DeskFilterValue): void {
    this.filter.set(filter);
    this.page.set(0);
  }

  choosePage(page: number): void {
    this.page.set(page);
  }

  reload(): void {
    this.list.reload();
  }

  askCreateRooms(query: DeskRoomsQuery | undefined): void {
    this.createQuery.set(query);
  }

  /** A change keeps the booking's hotel: only the stay and the party are asked. */
  askChangeRooms(bookingId: string, query: StayChangeQuery | undefined): void {
    this.changeQuery.set(
      query && {
        bookingId,
        checkIn: query.checkIn,
        checkOut: query.checkOut,
        guests: query.guests,
      }
    );
  }

  read(id: string): Observable<DeskBooking> {
    return this.desk.read(id);
  }

  /** Confirm, ask to call or cancel: the decisions that take nothing but the booking. */
  decide(action: DeskAction, id: string): Observable<DeskBooking> {
    if (action === DeskAction.Confirm) return this.desk.confirm(id);
    if (action === DeskAction.RequestCall) return this.desk.askForCall(id);
    return this.desk.cancel(id);
  }

  reject(id: string, reason: string): Observable<DeskBooking> {
    return this.desk.reject(id, reason);
  }

  change(id: string, input: StayInput): Observable<DeskBooking> {
    return this.desk.change(id, input);
  }

  create(input: DeskBookingInput): Observable<DeskBooking> {
    return this.desk.create(input);
  }
}
