import { Component, computed, inject, signal } from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { RequestState } from '@core/errors/request-state';
import { StaffInput } from '@shared/api/generated/api-models';
import { DataRow } from '@shared/models/data-row.model';
import { LoadStatus } from '@shared/models/load-status.enum';
import { AdminHotelService } from '@shared/services/admin-hotel-service/admin-hotel-service';
import { ConfirmService } from '@shared/services/confirm-service/confirm-service';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { AlertMessage } from '@shared/ui/alert-message/alert-message';
import { DataTable } from '@shared/ui/data-table/data-table';
import { SegmentTabs } from '@shared/ui/segment-tabs/segment-tabs';
import { chooseResourceStatus } from '@shared/utils/choose-resource-status.util';
import { readResourceValue } from '@shared/utils/read-resource-value.util';
import { AddStaffDialog } from './components/add-staff-dialog/add-staff-dialog';
import {
  ADD_STAFF_TEXT,
  ADMIN_STAFF_TEXT,
  STAFF_ACTION_TEXT,
  STAFF_COLUMNS,
  STAFF_FAILURES,
  STAFF_STATUS_LABELS,
  STAFF_TABLE_TEXT,
  STAFF_TABS,
} from './models/admin-staff.constants';
import { StaffAction } from './models/staff-action.enum';
import { StaffTab } from './models/staff-tab.enum';
import { StaffService } from './services/staff-service/staff-service';
import { describeStaffAction } from './utils/describe-staff-action.util';
import { listStaffActions } from './utils/list-staff-actions.util';
import { toStaffRow } from './utils/to-staff-row.util';

/**
 * The staff for admins (pattern staff-admin, DEF-UI-09, BKG-STAFF-001): tabs Staff and Archive, a
 * table with search, a status filter, sort, pages and selection; Block, Unblock and Archive, each
 * enabled only when it applies to every selected account and asked first naming the e-mails; "Add"
 * invites a receptionist of a hotel or an admin.
 */
@Component({
  selector: 'ht-admin-staff-page',
  imports: [ButtonDirective, AlertMessage, DataTable, SegmentTabs, AddStaffDialog],
  templateUrl: './admin-staff-page.html',
})
export class AdminStaffPage {
  private readonly staff = inject(StaffService);
  private readonly hotels = inject(AdminHotelService);
  private readonly confirmations = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly text = ADMIN_STAFF_TEXT;
  protected readonly tabs = STAFF_TABS;
  protected readonly columns = STAFF_COLUMNS;
  protected readonly tableText = STAFF_TABLE_TEXT;
  protected readonly pageSize = PRODUCT_CONFIG.domain.pages.staff;
  protected readonly loadStatus = LoadStatus;
  protected readonly statuses = Object.values(STAFF_STATUS_LABELS).map(label => ({ label }));
  protected readonly tab = signal<string>(StaffTab.Staff);
  protected readonly inArchive = computed(() => this.tab() === StaffTab.Archive);
  protected readonly list = this.staff.readStaff(this.inArchive);
  private readonly members = computed(() => readResourceValue(this.list)?.items ?? []);
  protected readonly rows = computed(() => this.members().map(toStaffRow));
  protected readonly status = computed(() => chooseResourceStatus(this.list, false));
  protected readonly selection = signal<DataRow[]>([]);
  private readonly selectedMembers = computed(() => {
    const ids = new Set(this.selection().map(row => row.id));
    return this.members().filter(member => ids.has(member.id));
  });
  protected readonly actions = computed(() => {
    const allowed = listStaffActions(this.selectedMembers());
    return Object.values(StaffAction).map(action => ({
      action,
      label: STAFF_ACTION_TEXT[action].label,
      danger: STAFF_ACTION_TEXT[action].danger,
      enabled: allowed.includes(action),
    }));
  });
  private readonly hotelList = this.hotels.readHotels();
  protected readonly hotelChoices = computed(() =>
    (readResourceValue(this.hotelList)?.items ?? []).map(hotel => ({
      label: `${hotel.name} · ${hotel.city}`,
      value: hotel.id,
    }))
  );
  protected readonly addOpen = signal(false);
  protected readonly request = new RequestState();
  protected readonly inviteRequest = new RequestState();

  protected chooseTab(tab: string): void {
    this.tab.set(tab);
    this.selection.set([]);
  }

  protected async apply(action: StaffAction): Promise<void> {
    const members = this.selectedMembers();
    if (!(await this.confirmations.ask(describeStaffAction(action, members)))) return;
    this.request.run(this.staff.apply(action, members), {
      texts: STAFF_FAILURES,
      done: () => {
        this.selection.set([]);
        this.toast.showSuccess(STAFF_ACTION_TEXT[action].done);
        this.list.reload();
      },
    });
  }

  protected sendInvitation(invitation: StaffInput): void {
    this.inviteRequest.run(this.staff.sendInvitation(invitation), {
      texts: ADD_STAFF_TEXT.failures,
      done: () => {
        this.addOpen.set(false);
        this.toast.showSuccess(ADD_STAFF_TEXT.invited);
        this.list.reload();
      },
    });
  }
}
