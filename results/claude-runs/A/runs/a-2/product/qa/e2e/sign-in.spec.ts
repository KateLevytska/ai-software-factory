import { expect, test } from '@playwright/test';
import { ADMIN, PASSWORD, apiContext, lastCode, uniqueEmail } from '../support/api-client.ts';
import { World } from '../support/world.ts';

test.describe('one sign-in page for every role', () => {
  test('a malformed e-mail shows a field error and sends no request', async ({ page }) => {
    const loginRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/auth/login')) loginRequests.push(request.url());
    });
    await page.goto('/login');
    for (const email of ['anna@example', 'anna@', 'anna example.com']) {
      await page.getByLabel('E-mail').fill(email);
      await page.getByRole('textbox', { name: 'Пароль' }).fill('Secret123');
      await page.getByRole('button', { name: 'Увійти', exact: true }).click();
      await expect(page.locator('#login-email-error')).toContainText('name@example.com');
      await expect(page.getByLabel('E-mail')).toHaveAttribute('aria-invalid', 'true');
    }
    expect(loginRequests).toHaveLength(0);
  });

  test('each role signs in at /login with only an e-mail and a password, and the response role opens its area', async ({
    page,
  }) => {
    const world = new World(await apiContext());
    const hotel = await world.hotel();
    const customer = await world.customer();
    const desk = await world.receptionist(hotel.id);
    const accounts = [
      { email: customer.email, password: PASSWORD, area: /\/profile\/bookings$/, role: 'customer' },
      { email: desk.email, password: PASSWORD, area: /\/desk$/, role: 'receptionist' },
      { email: ADMIN.email, password: ADMIN.password, area: /\/admin\/staff$/, role: 'admin' },
    ];
    for (const account of accounts) {
      await page.goto('/login');
      await page.getByLabel('E-mail').fill(account.email);
      await page.getByRole('textbox', { name: 'Пароль' }).fill(account.password);
      const [request, response] = await Promise.all([
        page.waitForRequest((req) => req.url().endsWith('/api/auth/login') && req.method() === 'POST'),
        page.waitForResponse((res) => res.url().endsWith('/api/auth/login')),
        page.getByRole('button', { name: 'Увійти', exact: true }).click(),
      ]);
      expect(Object.keys(request.postDataJSON()).sort()).toEqual(['email', 'password']);
      expect((await response.json()).user.role).toBe(account.role);
      await expect(page).toHaveURL(account.area);
      await page.getByRole('button', { name: 'Вийти' }).click();
      await expect(page).toHaveURL('/');
    }
  });

  test('a person of one role cannot open the area of another', async ({ page }) => {
    const world = new World(await apiContext());
    const customer = await world.customer();
    await page.goto('/login');
    await page.getByLabel('E-mail').fill(customer.email);
    await page.getByRole('textbox', { name: 'Пароль' }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Увійти', exact: true }).click();
    await expect(page).toHaveURL(/\/profile\/bookings$/);
    await page.goto('/admin/staff');
    await expect(page).toHaveURL(/\/profile\/bookings$/);
    await page.goto('/desk');
    await expect(page).toHaveURL(/\/profile\/bookings$/);
  });

  test('a visitor registers, confirms the e-mail with the code and lands in their bookings', async ({ page }) => {
    const email = uniqueEmail('reg');
    await page.goto('/register');
    await page.getByLabel('Імʼя').fill('Марія');
    await page.getByLabel('Прізвище').fill('Нова');
    await page.getByLabel('E-mail').fill(email);
    await page.getByRole('textbox', { name: 'Пароль', exact: true }).fill(PASSWORD);
    await page.getByRole('textbox', { name: 'Повторіть пароль' }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Зареєструватися' }).click();
    await expect(page).toHaveURL(/\/confirm-email/);
    await page.getByLabel('Код з листа').fill(await lastCode(email));
    await page.getByRole('button', { name: 'Підтвердити' }).click();
    await expect(page).toHaveURL(/\/profile\/bookings$/);
    await expect(page.getByTestId('profile-name')).toHaveText('Марія Нова');
  });
});
