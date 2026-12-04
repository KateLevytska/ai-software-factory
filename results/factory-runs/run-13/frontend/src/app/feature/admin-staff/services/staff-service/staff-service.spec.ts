import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SessionService } from '@core/auth/session-service/session-service';
import { StaffRole, StaffStatus, type StaffMember } from '@shared/api/generated/api-models';
import { SortDirection } from '@shared/models/sort-direction.enum';
import { StaffAction } from '../../models/staff-action.enum';
import type { StaffQuery } from '../../models/staff.model';
import { StaffService } from './staff-service';

const SELF_ID = 'a-1';
const MEMBER: StaffMember = {
  id: SELF_ID,
  firstName: 'Олена',
  lastName: 'Мельник',
  email: 'olena@mail.com',
  role: StaffRole.Admin,
  hotels: [],
  createdAt: '2026-11-02T10:00:00Z',
  status: StaffStatus.Active,
  lastSignInAt: null,
};

describe('StaffService', () => {
  let service: StaffService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SessionService, useValue: { user: () => ({ id: SELF_ID }) } },
      ],
    });
    service = TestBed.inject(StaffService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-36 AC-1: asks for the page, the search, the status and the sort and maps the rows @BKG-STAFF-001', async () => {
    const query = signal<StaffQuery>({
      archived: false,
      search: 'olena',
      status: StaffStatus.Active,
      sort: { key: 'createdAt', direction: SortDirection.Descending },
      page: 2,
    });
    const resource = TestBed.runInInjectionContext(() => service.listResource(query));
    TestBed.tick();

    const req = http.expectOne(request => request.url === '/admin/staff');
    expect(req.request.params.get('archived')).toBe('false');
    expect(req.request.params.get('query')).toBe('olena');
    expect(req.request.params.getAll('status')).toEqual(['ACTIVE']);
    expect(req.request.params.get('sort')).toBe('createdAt,desc');
    expect(req.request.params.get('page')).toBe('1');
    req.flush({ items: [MEMBER], total: 11, page: 1, size: 10 });
    await TestBed.inject(ApplicationRef).whenStable();

    const list = resource.value();
    expect(list?.pageCount).toBe(2);
    expect(list?.items[0]).toMatchObject({ id: SELF_ID, isSelf: true, name: 'Олена Мельник' });
  });

  it('F-36 AC-2: the hotels are read only once they are wanted', async () => {
    const wanted = signal(false);
    const resource = TestBed.runInInjectionContext(() => service.listHotelsResource(wanted));
    TestBed.tick();
    http.expectNone('/admin/hotels');

    wanted.set(true);
    TestBed.tick();
    http
      .expectOne(request => request.url === '/admin/hotels')
      .flush({
        items: [
          {
            id: 'h-1',
            name: 'Forest Lodge',
            city: 'Яремче',
            country: 'Україна',
            stars: 4,
            roomsCount: 3,
          },
        ],
        total: 1,
        page: 0,
        size: 100,
      });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(resource.value()).toEqual([{ value: 'h-1', label: 'Forest Lodge' }]);
  });

  it('F-36 AC-2: posts the invitation to the staff path @BKG-STAFF-001', () => {
    let created: StaffMember | undefined;
    service
      .sendInvitation({ email: 'new.staff@mail.com', role: StaffRole.Admin })
      .subscribe(member => (created = member));

    const req = http.expectOne('/admin/staff');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'new.staff@mail.com', role: 'ADMIN' });
    req.flush(MEMBER);
    expect(created?.id).toBe(SELF_ID);
  });

  it.each([
    [StaffAction.Block, '/admin/staff/block'],
    [StaffAction.Unblock, '/admin/staff/unblock'],
    [StaffAction.Archive, '/admin/staff/archive'],
  ])('F-36 AC-3: %s posts the ids to %s @BKG-STAFF-001', (action, path) => {
    service.change(action, ['a-1', 'a-2']).subscribe();

    const req = http.expectOne(path);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ ids: ['a-1', 'a-2'] });
    req.flush({ items: [] });
  });
});
