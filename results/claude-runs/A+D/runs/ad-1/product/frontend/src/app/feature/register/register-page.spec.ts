import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import { Role } from '@shared/api/generated/api-models';
import { buildSession, submitForm, typeInto } from '../../testing/form-fixtures';
import { RegisterPage } from './register-page';
import { REGISTER_TEXT } from './models/register.constants';

function typeRegistration(element: HTMLElement, password: string): void {
  typeInto(element, REGISTER_TEXT.firstName, 'Олена');
  typeInto(element, REGISTER_TEXT.lastName, "О'Коннор");
  typeInto(element, REGISTER_TEXT.email, 'olena@mail.com');
  typeInto(element, REGISTER_TEXT.password, password);
  typeInto(element, REGISTER_TEXT.confirmPassword, password);
}

describe('RegisterPage', () => {
  let fixture: ComponentFixture<RegisterPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegisterPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(RegisterPage);
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('F-02 AC-4: a weak password lists what it lacks and sends nothing @BKG-AUTH-003', async () => {
    const element: HTMLElement = fixture.nativeElement;
    typeRegistration(element, 'password1');
    await fixture.whenStable();
    submitForm(element);
    await fixture.whenStable();
    expect(element.textContent).toContain('Щонайменше одну велику латинську літеру');
    expect(element.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
    http.expectNone(request => request.url.includes(AuthEndpoint.Register));
  });

  it('F-02 AC-4: registers a customer and goes on to confirm the e-mail', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const element: HTMLElement = fixture.nativeElement;
    typeRegistration(element, 'Hotel#2026');
    await fixture.whenStable();
    submitForm(element);
    await fixture.whenStable();
    const request = http.expectOne(req => req.url.endsWith(AuthEndpoint.Register));
    expect(request.request.body).toMatchObject({ firstName: 'Олена', email: 'olena@mail.com' });
    request.flush(buildSession(Role.Customer));
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(['/confirm-email'], {
      queryParams: { returnUrl: undefined },
    });
  });

  it('F-02 AC-4: an e-mail already registered says so', async () => {
    const element: HTMLElement = fixture.nativeElement;
    typeRegistration(element, 'Hotel#2026');
    await fixture.whenStable();
    submitForm(element);
    await fixture.whenStable();
    http
      .expectOne(req => req.url.endsWith(AuthEndpoint.Register))
      .flush({}, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    expect(element.textContent).toContain(REGISTER_TEXT.emailTaken);
  });
});
