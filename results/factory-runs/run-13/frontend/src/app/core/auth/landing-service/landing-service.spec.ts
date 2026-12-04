import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Role } from '@shared/api/generated/api-models';
import { SessionService } from '../session-service/session-service';
import { buildSession } from '../testing/build-session';
import { clearStoredSession } from '../testing/clear-stored-session';
import { LandingService } from './landing-service';

@Component({ template: '' })
class Page {}

describe('LandingService', () => {
  let service: LandingService;

  const enter = async (role: Role, returnUrl?: string) => {
    service.enter(buildSession({}, role), returnUrl);
    await TestBed.inject(ApplicationRef).whenStable();
  };

  beforeEach(() => {
    clearStoredSession();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'profile', component: Page },
          { path: 'reception', component: Page },
        ]),
      ],
    });
    service = TestBed.inject(LandingService);
  });

  afterEach(() => clearStoredSession());

  it('F-16 AC-1: keeps the session and leads a customer to /profile when there is no return path', async () => {
    await enter(Role.Customer);
    expect(TestBed.inject(SessionService).isSignedIn()).toBe(true);
    expect(TestBed.inject(Router).url).toBe('/profile');
  });

  it('F-16 AC-1: leads to the return path of this app when there is one, else to the area of the role', async () => {
    await enter(Role.Receptionist, '/profile');
    expect(TestBed.inject(Router).url).toBe('/profile');
    await enter(Role.Receptionist);
    expect(TestBed.inject(Router).url).toBe('/reception');
  });
});
