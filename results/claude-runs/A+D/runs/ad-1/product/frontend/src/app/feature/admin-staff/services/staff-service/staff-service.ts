import { Service, Signal, inject } from '@angular/core';
import { HttpClient, HttpResourceRef, httpResource } from '@angular/common/http';
import { Observable } from 'rxjs';
import { StaffInput, StaffList, StaffMember } from '@shared/api/generated/api-models';
import { StaffAction } from '../../models/staff-action.enum';
import { StaffEndpoint } from '../../models/staff-endpoint.enum';

const ACTION_PATHS: Readonly<Record<StaffAction, StaffEndpoint>> = {
  [StaffAction.Block]: StaffEndpoint.Block,
  [StaffAction.Unblock]: StaffEndpoint.Unblock,
  [StaffAction.Archive]: StaffEndpoint.Archive,
};

/** The admin's staff accounts (BKG-STAFF-001): the list of a tab, an invitation and the actions. */
@Service()
export class StaffService {
  private readonly http = inject(HttpClient);

  readStaff(archived: Signal<boolean>): HttpResourceRef<StaffList | undefined> {
    return httpResource<StaffList>(() => ({
      url: StaffEndpoint.Staff,
      params: { archived: archived() },
    }));
  }

  sendInvitation(input: StaffInput): Observable<StaffMember> {
    return this.http.post<StaffMember>(StaffEndpoint.Staff, input);
  }

  /** Block, unblock or archive the accounts together: one refused, none changed. */
  apply(action: StaffAction, members: readonly StaffMember[]): Observable<void> {
    return this.http.post<void>(ACTION_PATHS[action], { ids: members.map(member => member.id) });
  }
}
