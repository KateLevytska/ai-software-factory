import { LOCALE_ID, Service, Signal, inject } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { SessionService } from '@core/auth/session-service/session-service';
import type {
  AdminHotelPage,
  StaffInvite,
  StaffList,
  StaffMember,
  StaffPage,
} from '@shared/api/generated/api-models';
import type { SelectOption } from '@shared/models/select-option.model';
import { ADMIN_STAFF_CONFIG } from '../../admin-staff.config';
import { StaffAction } from '../../models/staff-action.enum';
import { StaffEndpoint } from '../../models/staff-endpoint.enum';
import type { StaffListViewModel, StaffQuery } from '../../models/staff.model';
import { toStaffHotelOptions } from '../../utils/to-staff-hotel-options.util';
import { toStaffList } from '../../utils/to-staff-list.util';
import { toStaffParams } from '../../utils/to-staff-params.util';

const ACTION_ENDPOINT: Record<StaffAction, StaffEndpoint> = {
  [StaffAction.Block]: StaffEndpoint.Block,
  [StaffAction.Unblock]: StaffEndpoint.Unblock,
  [StaffAction.Archive]: StaffEndpoint.Archive,
};

/** Reads the staff and the hotels to choose from, adds an account and blocks, unblocks or archives accounts through the API (BKG-STAFF-001); the base URL is the interceptor's (FE-DATA-01 … FE-DATA-05). */
@Service()
export class StaffService {
  private readonly http = inject(HttpClient);
  private readonly locale = inject(LOCALE_ID);
  private readonly session = inject(SessionService);

  /** The page of staff or of the archive; asks again whenever `query` changes (FE-STATE-04). */
  listResource(query: Signal<StaffQuery>) {
    return httpResource<StaffListViewModel>(
      () => ({ url: StaffEndpoint.List, params: toStaffParams(query()) }),
      {
        parse: raw => toStaffList(raw as StaffPage, this.locale, this.session.user()?.id ?? null),
      }
    );
  }

  /** The hotels of the add dialog's list; idle until the dialog is first asked for (`wanted`). */
  listHotelsResource(wanted: Signal<boolean>) {
    return httpResource<readonly SelectOption[]>(
      () =>
        wanted()
          ? { url: StaffEndpoint.Hotels, params: { size: ADMIN_STAFF_CONFIG.hotelChoicesSize } }
          : undefined,
      { parse: raw => toStaffHotelOptions(raw as AdminHotelPage) }
    );
  }

  /** Adds a receptionist or an admin as invited and sends the code; 409 for an e-mail that has an account. */
  sendInvitation(invitation: StaffInvite) {
    return this.http.post<StaffMember>(StaffEndpoint.List, invitation);
  }

  /** Blocks, unblocks or archives the accounts, all or none; 409 for oneself, the last active admin or an archived one. */
  change(action: StaffAction, ids: readonly string[]) {
    return this.http.post<StaffList>(ACTION_ENDPOINT[action], { ids });
  }
}
