import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import { SessionService } from '@core/auth/session-service/session-service';
import { Role } from '@shared/api/generated/api-models';
import { buildSession, submitForm, typeInto } from '../../testing/form-fixtures';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(LoginPage);
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('F-02 AC-2: a malformed e-mail shows its error and sends no request @BKG-AUTH-002', async () => {
    const element: HTMLElement = fixture.nativeElement;
    typeInto(element, 'E-mail', 'guest@hotel');
    typeInto(element, 'Пароль', 'Hotel#2026');
    await fixture.whenStable();
    submitForm(element);
    await fixture.whenStable();
    expect(element.textContent).toContain('name@domain.ua');
    expect(element.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
    http.expectNone(request => request.url.includes(AuthEndpoint.Login));
  });

  it('F-02 AC-1: sends only the credentials and lands where the answered role works', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const element: HTMLElement = fixture.nativeElement;
    typeInto(element, 'E-mail', 'desk@hotel.ua');
    typeInto(element, 'Пароль', 'Hotel#2026');
    await fixture.whenStable();
    submitForm(element);
    await fixture.whenStable();
    const request = http.expectOne(req => req.url.endsWith(AuthEndpoint.Login));
    expect(request.request.body).toEqual({ email: 'desk@hotel.ua', password: 'Hotel#2026' });
    request.flush(buildSession(Role.Receptionist));
    await fixture.whenStable();
    expect(TestBed.inject(SessionService).role()).toBe(Role.Receptionist);
    expect(navigate).toHaveBeenCalledWith(['/reception']);
  });

  it('F-02 AC-3: wrong credentials show the server words with the attempts left @DEF-SEC-02', async () => {
    const element: HTMLElement = fixture.nativeElement;
    typeInto(element, 'E-mail', 'desk@hotel.ua');
    typeInto(element, 'Пароль', 'Hotel#2026');
    await fixture.whenStable();
    submitForm(element);
    await fixture.whenStable();
    http
      .expectOne(req => req.url.endsWith(AuthEndpoint.Login))
      .flush(
        { status: 401, detail: 'Невірний e-mail або пароль. Залишилось спроб: 4.' },
        { status: 401, statusText: 'Unauthorized' }
      );
    await fixture.whenStable();
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Залишилось спроб: 4');
  });
});
