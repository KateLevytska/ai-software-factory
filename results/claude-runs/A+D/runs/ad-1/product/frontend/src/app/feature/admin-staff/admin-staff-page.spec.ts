import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { StaffMember, UserStatus } from '@shared/api/generated/api-models';
import { ConfirmService } from '@shared/services/confirm-service/confirm-service';
import { DataTable } from '@shared/ui/data-table/data-table';
import { STAFF_MEMBER } from '../../testing/staff-fixture';
import { AdminStaffPage } from './admin-staff-page';
import {
  ADD_STAFF_TEXT,
  ADMIN_STAFF_TEXT,
  STAFF_ACTION_TEXT,
  STAFF_FAILURES,
} from './models/admin-staff.constants';
import { StaffAction } from './models/staff-action.enum';

const BLOCKED: StaffMember = {
  ...STAFF_MEMBER,
  id: 'staff-2',
  email: 'ivan@mail.com',
  status: UserStatus.Blocked,
};

describe('AdminStaffPage', () => {
  let fixture: ComponentFixture<AdminStaffPage>;
  let http: HttpTestingController;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminStaffPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminStaffPage);
    TestBed.tick();
    http
      .expectOne(req => req.url === '/admin/staff' && req.params.get('archived') === 'false')
      .flush({ items: [STAFF_MEMBER, BLOCKED] });
    http.expectOne('/admin/hotels').flush({ items: [] });
    await fixture.whenStable();
    element = fixture.nativeElement;
  });

  afterEach(() => http.verify());

  const findButton = (label: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('button')].find(
      button => button.textContent?.trim() === label
    );

  async function select(...members: StaffMember[]): Promise<void> {
    const table = fixture.debugElement.query(By.directive(DataTable))
      .componentInstance as DataTable;
    const rows = members.map(member => ({ id: member.id }));
    table.selection.set(rows);
    await fixture.whenStable();
  }

  it('F-10 AC-1: lists the staff with their states in words @BKG-STAFF-001', () => {
    expect(element.textContent).toContain('olena@mail.com');
    expect(element.textContent).toContain('ivan@mail.com');
    expect(findButton(STAFF_ACTION_TEXT[StaffAction.Block].label)?.disabled).toBe(true);
  });

  it('F-10 AC-3: enables only the actions that apply to every selected account @BKG-STAFF-001', async () => {
    await select(STAFF_MEMBER, BLOCKED);
    expect(findButton(STAFF_ACTION_TEXT[StaffAction.Block].label)?.disabled).toBe(true);
    expect(findButton(STAFF_ACTION_TEXT[StaffAction.Unblock].label)?.disabled).toBe(true);
    expect(findButton(STAFF_ACTION_TEXT[StaffAction.Archive].label)?.disabled).toBe(false);
  });

  it('F-10 AC-3: blocks after asking with the e-mails; a refused set is explained @BKG-STAFF-001', async () => {
    const ask = vi.spyOn(TestBed.inject(ConfirmService), 'ask').mockResolvedValue(true);
    await select(STAFF_MEMBER);
    findButton(STAFF_ACTION_TEXT[StaffAction.Block].label)?.click();
    await fixture.whenStable();
    expect(ask).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('olena@mail.com') })
    );
    const request = http.expectOne('/admin/staff/block');
    expect(request.request.body).toEqual({ ids: ['staff-1'] });
    request.flush({ status: 409, rule: 'BKG-STAFF-001' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    expect(element.textContent).toContain(STAFF_FAILURES.byRule?.['BKG-STAFF-001']);
  });

  it('F-10 AC-1: the archive tab reads the archived accounts without selection', async () => {
    findButton('Архів')?.click();
    TestBed.tick();
    http.expectOne(req => req.params.get('archived') === 'true').flush({ items: [] });
    await fixture.whenStable();
    expect(element.querySelector('p-table-header-checkbox')).toBeNull();
  });

  it('F-10 AC-2: Add opens the invitation dialog @BKG-STAFF-001', async () => {
    findButton(ADMIN_STAFF_TEXT.add)?.click();
    await fixture.whenStable();
    expect(document.body.textContent).toContain(ADD_STAFF_TEXT.title);
  });
});
