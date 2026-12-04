import { render, settle, submitForm, type } from '../../../testing/render';
import { RegisterPage } from './register.page';

describe('RegisterPage', () => {
  function fill(element: HTMLElement, values: { email: string; password: string; confirmation: string }) {
    type(element, '#reg-first', 'Олена');
    type(element, '#reg-last', 'Коваль');
    type(element, '#reg-email', values.email);
    type(element, '#reg-password', values.password);
    type(element, '#reg-password-confirmation', values.confirmation);
  }

  it('checks the e-mail format, the password rules and the confirmation before sending anything', async () => {
    const { fixture, element, http } = await render(RegisterPage);
    fill(element, { email: 'olena@mail', password: 'password', confirmation: 'другий' });
    await submitForm(fixture);

    expect(element.querySelector('#reg-email-error')?.textContent).toContain('name@example.com');
    expect(element.querySelector('#reg-password-error')?.textContent).toContain('літеру та одну цифру');
    expect(element.querySelector('#reg-password-confirmation-error')?.textContent).toContain('не збігаються');
    http.expectNone(() => true);
  });

  it('registers with the names, the e-mail and the password with its confirmation', async () => {
    const { fixture, element, http } = await render(RegisterPage);
    fill(element, { email: 'olena@example.com', password: 'Secret123', confirmation: 'Secret123' });
    await submitForm(fixture);

    const request = http.expectOne((req) => req.url.endsWith('/api/auth/register'));
    expect(request.request.body).toEqual({
      firstName: 'Олена',
      lastName: 'Коваль',
      email: 'olena@example.com',
      password: 'Secret123',
      passwordConfirmation: 'Secret123',
    });
  });

  it('shows the error the server gives for a field', async () => {
    const { fixture, element, http } = await render(RegisterPage);
    fill(element, { email: 'taken@example.com', password: 'Secret123', confirmation: 'Secret123' });
    await submitForm(fixture);
    http
      .expectOne((req) => req.url.endsWith('/api/auth/register'))
      .flush(
        {
          error: {
            code: 'EMAIL_TAKEN',
            message: 'Цей e-mail уже зареєстровано',
            fields: { email: 'Цей e-mail уже зареєстровано. Увійдіть' },
          },
        },
        { status: 409, statusText: 'Conflict' },
      );
    await settle(fixture);
    await settle(fixture);
    expect(element.querySelector('#reg-email-error')?.textContent).toContain('уже зареєстровано');
  });
});
