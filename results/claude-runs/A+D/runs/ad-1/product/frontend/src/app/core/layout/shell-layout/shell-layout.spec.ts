import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { SessionService } from '@core/auth/session-service/session-service';
import { NotificationEndpoint } from '@core/notifications/notification-endpoint.enum';
import { Role } from '@shared/api/generated/api-models';
import { buildSession, provideMemorySession } from '../../../testing/form-fixtures';
import { ShellLayout } from './shell-layout';

describe('ShellLayout', () => {
  let fixture: ComponentFixture<ShellLayout>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShellLayout],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideMemorySession(),
        ConfirmationService,
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function render(): Promise<HTMLElement> {
    fixture = TestBed.createComponent(ShellLayout);
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  it('F-01 AC-1: frames the page with the header and the footer', async () => {
    const element = await render();
    expect(element.querySelector('header')).not.toBeNull();
    expect(element.querySelector('main router-outlet')).not.toBeNull();
    // The routed page fills the main down to the footer (DEF-DS-05).
    expect(element.querySelector('main')?.classList.contains('page-outlet')).toBe(true);
    expect(element.querySelector('footer')).not.toBeNull();
  });

  it('F-04 AC-1: a customer gets the bell with the unread count @BKG-NTF-001', async () => {
    TestBed.inject(SessionService).start(buildSession(Role.Customer));
    const element = await render();
    http.expectOne(NotificationEndpoint.UnreadCount).flush({ count: 3 });
    await fixture.whenStable();
    expect(element.querySelector('ht-notification-bell')).not.toBeNull();
    expect(element.textContent).toContain('3');
  });

  it('F-04 AC-4: an admin has no bell and asks nothing about notifications @BKG-NTF-001', async () => {
    TestBed.inject(SessionService).start(buildSession(Role.Admin));
    const element = await render();
    http.expectNone(NotificationEndpoint.UnreadCount);
    expect(element.querySelector('ht-notification-bell')).toBeNull();
  });
});
