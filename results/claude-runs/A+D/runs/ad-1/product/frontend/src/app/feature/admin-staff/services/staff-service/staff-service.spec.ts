import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Role } from '@shared/api/generated/api-models';
import { STAFF_MEMBER } from '../../../../testing/staff-fixture';
import { StaffAction } from '../../models/staff-action.enum';
import { StaffService } from './staff-service';

describe('StaffService', () => {
  let service: StaffService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(StaffService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('F-10 AC-1: reads the staff or the archive @BKG-STAFF-001', async () => {
    const archived = signal(false);
    TestBed.runInInjectionContext(() => service.readStaff(archived));
    TestBed.tick();
    http.expectOne(req => req.params.get('archived') === 'false').flush({ items: [] });
    archived.set(true);
    TestBed.tick();
    http.expectOne(req => req.params.get('archived') === 'true').flush({ items: [] });
    await TestBed.inject(ApplicationRef).whenStable();
  });

  it('F-10 AC-2: invites and sends each action with the ids @BKG-STAFF-001', () => {
    service.sendInvitation({ email: 'new@mail.com', role: Role.Admin }).subscribe();
    expect(http.expectOne('/admin/staff').request.body).toEqual({
      email: 'new@mail.com',
      role: Role.Admin,
    });
    for (const [action, url] of [
      [StaffAction.Block, '/admin/staff/block'],
      [StaffAction.Unblock, '/admin/staff/unblock'],
      [StaffAction.Archive, '/admin/staff/archive'],
    ] as const) {
      service.apply(action, [STAFF_MEMBER, { ...STAFF_MEMBER, id: 'b' }]).subscribe();
      expect(http.expectOne(url).request.body).toEqual({ ids: ['staff-1', 'b'] });
    }
  });
});
