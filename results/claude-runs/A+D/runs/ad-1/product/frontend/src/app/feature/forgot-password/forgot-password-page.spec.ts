import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import { submitForm, typeInto } from '../../testing/form-fixtures';
import { ForgotPasswordPage } from './forgot-password-page';
import { FORGOT_PASSWORD_TEXT } from './models/forgot-password.constants';

describe('ForgotPasswordPage', () => {
  let fixture: ComponentFixture<ForgotPasswordPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ForgotPasswordPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ForgotPasswordPage);
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('F-02 AC-6: a code goes to the e-mail, then the new password is saved @DEF-ACC-08', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const element: HTMLElement = fixture.nativeElement;
    typeInto(element, FORGOT_PASSWORD_TEXT.email, 'olena@mail.com');
    await fixture.whenStable();
    submitForm(element);
    await fixture.whenStable();
    http.expectOne(req => req.url.endsWith(AuthEndpoint.PasswordReset)).flush(null);
    await fixture.whenStable();
    expect(element.textContent).toContain(FORGOT_PASSWORD_TEXT.sent('olena@mail.com'));
    typeInto(element, FORGOT_PASSWORD_TEXT.code, '123456');
    typeInto(element, FORGOT_PASSWORD_TEXT.password, 'Newpass#2027');
    typeInto(element, FORGOT_PASSWORD_TEXT.confirmPassword, 'Newpass#2027');
    await fixture.whenStable();
    submitForm(element);
    await fixture.whenStable();
    const reset = http.expectOne(req => req.url.endsWith(AuthEndpoint.PasswordResetConfirm));
    expect(reset.request.body).toMatchObject({ email: 'olena@mail.com', code: '123456' });
    reset.flush(null);
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});
