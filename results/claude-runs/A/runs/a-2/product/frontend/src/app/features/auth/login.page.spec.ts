import { Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { render, settle, submitForm, type } from '../../../testing/render';
import { LoginPage } from './login.page';

describe('LoginPage', () => {
  afterEach(() => localStorage.clear());

  it('shows a field error for a malformed e-mail and sends no request', async () => {
    const { fixture, element, http } = await render(LoginPage);
    type(element, '#login-email', 'anna@example');
    type(element, '#login-password', 'Secret123');
    await submitForm(fixture);

    expect(element.querySelector('#login-email-error')?.textContent).toContain('name@example.com');
    expect(element.querySelector('#login-email')!.getAttribute('aria-invalid')).toBe('true');
    http.expectNone(() => true);
  });

  it('sends only the e-mail and the password, and opens the area of the role the server returns', async () => {
    const { fixture, element, http } = await render(LoginPage);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    type(element, '#login-email', 'boss@example.com');
    type(element, '#login-password', 'Secret123');
    await submitForm(fixture);

    const request = http.expectOne((req) => req.url.endsWith('/api/auth/login'));
    expect(request.request.body).toEqual({ email: 'boss@example.com', password: 'Secret123' });
    request.flush({
      token: 'token-token-token-token-token',
      user: {
        id: 1,
        email: 'boss@example.com',
        firstName: 'A',
        lastName: 'B',
        phone: null,
        role: 'admin',
        hotelId: null,
        status: 'active',
        photoUrl: null,
        emailConfirmed: true,
      },
    });
    await settle(fixture);

    expect(navigate).toHaveBeenCalledWith('/admin/staff');
  });

  it('shows the message of the server for wrong credentials', async () => {
    const { fixture, element, http } = await render(LoginPage);
    type(element, '#login-email', 'anna@example.com');
    type(element, '#login-password', 'Wrong123');
    await submitForm(fixture);

    http
      .expectOne((req) => req.url.endsWith('/api/auth/login'))
      .flush(
        { error: { code: 'INVALID_CREDENTIALS', message: 'Невірний e-mail або пароль' } },
        { status: 401, statusText: 'Unauthorized' },
      );
    await settle(fixture);

    expect(element.querySelector('[data-testid="login-error"]')?.textContent).toContain('Невірний e-mail або пароль');
  });
});
