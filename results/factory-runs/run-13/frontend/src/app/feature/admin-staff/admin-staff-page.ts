import {
  Component,
  LOCALE_ID,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormField, form } from '@angular/forms/signals';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { RequestState } from '@core/errors/request-state';
import type { StaffInvite } from '@shared/api/generated/api-models';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import type { DataTableSort } from '@shared/models/data-table-sort.model';
import { DataTableVariant } from '@shared/models/data-table-variant.enum';
import { ListFilterVariant } from '@shared/models/list-filter-variant.enum';
import { ListView } from '@shared/models/list-view.enum';
import { ToastService } from '@shared/services/toast-service/toast-service';
import { AdminPage } from '@shared/ui/admin-page/admin-page';
import { Button } from '@shared/ui/button/button';
import { ConfirmDialog } from '@shared/ui/confirm-dialog/confirm-dialog';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { ErrorState } from '@shared/ui/error-state/error-state';
import { Icon } from '@shared/ui/icon/icon';
import { ListFilter } from '@shared/ui/list-filter/list-filter';
import { SelectField } from '@shared/ui/select-field/select-field';
import { Tabs } from '@shared/ui/tabs/tabs';
import { TextField } from '@shared/ui/text-field/text-field';
import { findListView } from '@shared/utils/find-list-view.util';
import { findPluralNoun } from '@shared/utils/find-plural-noun.util';
import { ADMIN_STAFF_CONFIG } from './admin-staff.config';
import { AddStaffDialog } from './components/add-staff-dialog/add-staff-dialog';
import { StaffTable } from './components/staff-table/staff-table';
import {
  ADMIN_STAFF_TEXT,
  ARCHIVED_ACCOUNT_WORDS,
  STAFF_STATUS_OPTIONS,
  STAFF_TABS,
  STAFF_WORDS,
} from './models/admin-staff.constants';
import { StaffTab } from './models/staff-tab.enum';
import type { StaffInviteFormModel, StaffQuery, StaffRowViewModel } from './models/staff.model';
import { StaffActionState } from './services/staff-action-state/staff-action-state';
import { StaffService } from './services/staff-service/staff-service';
import { describeStaffInviteRefusals } from './utils/describe-staff-invite-refusals.util';
import { listAllowedStaffActions } from './utils/list-allowed-staff-actions.util';
import { toStaffInvite } from './utils/to-staff-invite.util';

const FIRST_PAGE = 1;
const NO_ROWS: readonly StaffRowViewModel[] = [];

/**
 * The admin's staff (`/admin/staff`, UC-21, BKG-STAFF-001, pattern staff-admin): the staff and the
 * archive in tabs, a table with search, sort, a status filter and pages, the add dialog, and Block,
 * Unblock and Archive of the chosen accounts, each asking first (DEF-UI-14). A refusal of the server
 * (oneself, the last active admin) is said in a toast and changes nothing. Only an admin reaches the
 * page: the route's guard leads anyone else to their own area.
 */
@Component({
  selector: 'ht-admin-staff-page',
  imports: [
    AddStaffDialog,
    AdminPage,
    Button,
    ConfirmDialog,
    EmptyState,
    ErrorState,
    FormField,
    Icon,
    ListFilter,
    SelectField,
    StaffTable,
    Tabs,
    TextField,
  ],
  templateUrl: './admin-staff-page.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class AdminStaffPage {
  private readonly locale = inject(LOCALE_ID);
  private readonly toast = inject(ToastService);
  private readonly service = inject(StaffService);

  protected readonly text = ADMIN_STAFF_TEXT;
  protected readonly tabs = STAFF_TABS;
  protected readonly statusOptions = STAFF_STATUS_OPTIONS;
  protected readonly views = ListView;
  protected readonly secondary = ButtonVariant.Secondary;

  protected readonly tab = signal<string>(StaffTab.Staff);
  protected readonly filterModel = signal({ search: '', status: '' });
  protected readonly filterForm = form(this.filterModel);
  protected readonly sort = signal<DataTableSort | null>(ADMIN_STAFF_CONFIG.defaultSort);
  private readonly appliedSearch = toSignal(
    toObservable(computed(() => this.filterModel().search.trim())).pipe(
      debounceTime(ADMIN_STAFF_CONFIG.searchDebounceMs),
      distinctUntilChanged()
    ),
    { initialValue: '' }
  );
  private readonly archived = computed(() => this.tab() === StaffTab.Archive);
  /** The status filter is the staff tab's: the archive is searched without one. */
  private readonly appliedStatus = computed(() =>
    this.archived() ? '' : this.filterModel().status
  );
  /** The page goes back to the first whenever the list's conditions change. */
  protected readonly page = linkedSignal<unknown, number>({
    source: () => [this.archived(), this.appliedSearch(), this.appliedStatus(), this.sort()],
    computation: () => FIRST_PAGE,
  });
  private readonly query = computed<StaffQuery>(() => ({
    archived: this.archived(),
    search: this.appliedSearch(),
    status: this.appliedStatus(),
    sort: this.sort(),
    page: this.page(),
  }));
  /** The keys of the chosen rows: they go with any change of the list, so a chosen account is always on the page. */
  protected readonly selected = linkedSignal<StaffQuery, readonly string[]>({
    source: this.query,
    computation: () => [],
  });

  private readonly staff = this.service.listResource(this.query);
  protected readonly list = computed(() =>
    this.staff.hasValue() ? this.staff.value() : undefined
  );
  protected readonly rows = computed(() => this.list()?.items ?? NO_ROWS);
  protected readonly view = computed(() =>
    findListView({
      loading: this.staff.isLoading(),
      failed: this.staff.error() !== undefined,
      total: this.list()?.total,
    })
  );
  protected readonly isStaffTab = computed(() => !this.archived());
  protected readonly isFiltered = computed(
    () => this.appliedSearch() !== '' || this.appliedStatus() !== ''
  );
  /** The filter is shown on the staff tab always, and on the archive while it has anything to search. */
  protected readonly showFilter = computed(
    () => this.isStaffTab() || this.view() !== ListView.Empty || this.isFiltered()
  );
  protected readonly filterVariant = computed(() =>
    this.isStaffTab() ? ListFilterVariant.Default : ListFilterVariant.Search
  );
  protected readonly tableVariant = computed(() => {
    if (this.view() === ListView.Loading) return DataTableVariant.Loading;
    return this.isStaffTab() ? DataTableVariant.Default : DataTableVariant.Archive;
  });
  /** What the empty list says: nothing matches the search or the filter, or the archive has no account yet. */
  protected readonly emptyCopy = computed(() =>
    this.isStaffTab() || this.isFiltered()
      ? { title: ADMIN_STAFF_TEXT.emptyTitle, hint: ADMIN_STAFF_TEXT.emptyHint }
      : { title: ADMIN_STAFF_TEXT.archiveEmptyTitle, hint: ADMIN_STAFF_TEXT.archiveEmptyHint }
  );
  protected readonly countText = computed(() => {
    const list = this.list();
    if (!list) return '';
    return this.archived()
      ? ADMIN_STAFF_TEXT.count(
          list.total,
          findPluralNoun(ARCHIVED_ACCOUNT_WORDS, list.total, this.locale)
        )
      : ADMIN_STAFF_TEXT.count(list.total, findPluralNoun(STAFF_WORDS, list.total, this.locale));
  });
  private readonly selectedRows = computed(() =>
    this.rows().filter(row => this.selected().includes(row.id))
  );
  protected readonly allowed = computed(() =>
    listAllowedStaffActions(this.selectedRows().map(row => row.status))
  );

  /** The question of each action, and its request. */
  protected readonly actions = new StaffActionState(this.selectedRows, () => this.finishAction());

  /** The add dialog: open while the admin adds an account; its form is new each time. */
  protected readonly adding = signal(false);
  private readonly hotelsWanted = signal(false);
  private readonly hotels = this.service.listHotelsResource(this.hotelsWanted);
  protected readonly hotelOptions = computed(() =>
    this.hotels.hasValue() ? this.hotels.value() : []
  );
  protected readonly hotelsFailed = computed(() => this.hotels.error() !== undefined);
  protected readonly invitation = new RequestState();
  private readonly invited = signal<StaffInvite | null>(null);
  protected readonly inviteRefusals = computed(() =>
    describeStaffInviteRefusals(this.invitation.error(), this.invited())
  );

  constructor() {
    // A failure no field of the dialog explains (a server error, no network) is said in a toast (FE-ERR-03).
    effect(() => {
      const message = this.invitation.message();
      if (message !== null)
        untracked(() => this.toast.showError(ADMIN_STAFF_TEXT.addFailedTitle, { detail: message }));
    });
  }

  protected resetFilter(): void {
    this.filterModel.set({ search: '', status: '' });
  }

  protected retry(): void {
    this.staff.reload();
  }

  protected openAdd(): void {
    this.hotelsWanted.set(true);
    this.adding.set(true);
  }

  protected closeAdd(): void {
    if (!this.invitation.busy()) this.adding.set(false);
  }

  protected sendInvitation(values: StaffInviteFormModel): void {
    const invitation = toStaffInvite(values);
    if (invitation === null) return;
    this.invited.set(invitation);
    this.invitation.run(this.service.sendInvitation(invitation), {
      texts: { fallback: ADMIN_STAFF_TEXT.addFailed },
      done: member => {
        this.adding.set(false);
        this.toast.showSuccess(ADMIN_STAFF_TEXT.invitedTitle, {
          detail: ADMIN_STAFF_TEXT.invited(member.email),
        });
        this.staff.reload();
      },
    });
  }

  private finishAction(): void {
    this.selected.set([]);
    this.staff.reload();
  }
}
