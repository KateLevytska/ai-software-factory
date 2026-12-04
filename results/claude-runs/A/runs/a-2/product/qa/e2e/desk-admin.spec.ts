import { expect, test, type Page } from '@playwright/test';
import { ADMIN, PASSWORD, apiContext, call, stay, uniqueEmail } from '../support/api-client.ts';
import { World } from '../support/world.ts';

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(email);
  await page.getByRole('textbox', { name: 'Пароль' }).fill(password);
  await page.getByRole('button', { name: 'Увійти', exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

test.describe('the front desk', () => {
  test('asks for a call and rejects with a reason from the menu of a new booking', async ({ page }) => {
    const api = await apiContext();
    const world = new World(api);
    const hotel = await world.hotel();
    const desk = await world.receptionist(hotel.id);
    const customer = await world.customer();
    await call(api, 'POST', '/bookings', {
      token: customer.token,
      data: { roomId: hotel.rooms[0]!.id, ...stay(12, 2), guests: 1 },
    });

    await signIn(page, desk.email);
    await expect(page.getByTestId('desk-hotel')).toHaveText(hotel.name);
    const card = page.getByTestId('booking-card').first();
    await card.getByRole('button', { name: /Інші дії/ }).click();
    await page.getByRole('menuitem', { name: 'Попросити дзвінок' }).click();
    await expect(card.getByTestId('status')).toHaveText('Готель просить про дзвінок');

    await card.getByRole('button', { name: /Інші дії/ }).click();
    await page.getByRole('menuitem', { name: 'Відхилити з причиною' }).click();
    const form = page.getByTestId('reject-form');
    await form.getByRole('button', { name: 'Відхилити' }).click();
    await expect(page.locator('#reject-reason-error')).toContainText('причину');
    await form.getByLabel('Причина відхилення').fill('Готель закрито на санобробку');
    await form.getByRole('button', { name: 'Відхилити' }).click();
    await expect(card.getByTestId('status')).toHaveText('Відхилено');
    await expect(card.getByTestId('rejection-reason')).toContainText('санобробку');
  });

  test('books a room for a visitor who called, and filters bookings by state and guest', async ({ page }) => {
    const world = new World(await apiContext());
    const hotel = await world.hotel();
    const desk = await world.receptionist(hotel.id);
    await signIn(page, desk.email);
    await page.getByRole('button', { name: 'Нове бронювання' }).click();
    const editor = page.getByTestId('booking-editor');
    await editor.getByLabel('Дати проживання: заїзд і виїзд').click();
    // Two days of the calendar: tomorrow and the day after.
    const days = page.locator('.p-datepicker-calendar td:not(.p-datepicker-other-month) span:not(.p-disabled)');
    await days.nth(1).click();
    await days.nth(2).click();
    await editor.getByText('Гість без облікового запису').click();
    await expect(editor.getByTestId('editor-room')).not.toContainText('Спершу виберіть дати');
    await editor.getByTestId('editor-room').selectOption({ index: 1 });
    await editor.getByLabel('Імʼя та прізвище гостя').fill('Степан Дзвінок');
    await editor.getByLabel('Телефон гостя').fill('+380671234567');
    await editor.getByLabel('E-mail гостя').fill('not-an-email');
    await editor.getByRole('button', { name: 'Забронювати' }).click();
    await expect(page.locator('#editor-visitor-email-error')).toContainText('name@example.com');
    await editor.getByLabel('E-mail гостя').fill('');
    await editor.getByRole('button', { name: 'Забронювати' }).click();

    const card = page.getByTestId('booking-card').filter({ hasText: 'Степан Дзвінок' });
    await expect(card.getByTestId('status')).toHaveText('Підтверджено');
    await expect(card).toContainText('Гість без облікового запису');

    await page.getByLabel('Стан').selectOption('pending');
    await page.getByRole('button', { name: 'Показати' }).click();
    await expect(page.getByTestId('booking-card')).toHaveCount(0);
    await page.getByLabel('Стан').selectOption('');
    await page.getByLabel('Гість').fill('Степан');
    await page.getByRole('button', { name: 'Показати' }).click();
    await expect(page.getByTestId('booking-card')).toHaveCount(1);
  });
});

test.describe('the admin area', () => {
  test('adds a receptionist to a hotel, blocks and unblocks them', async ({ page }) => {
    const world = new World(await apiContext());
    const hotel = await world.hotel();
    const email = uniqueEmail('new-desk');
    await signIn(page, ADMIN.email, ADMIN.password);
    await expect(page).toHaveURL(/\/admin\/staff$/);
    await page.getByRole('button', { name: 'Додати працівника' }).click();
    const form = page.getByTestId('staff-form');
    await form.getByLabel('Готель').selectOption({ label: `${hotel.name}, ${hotel.city}` });
    await form.getByLabel('Імʼя').fill('Новий');
    await form.getByLabel('Прізвище').fill('Рецепціоніст');
    await form.getByLabel('E-mail').fill('wrong@');
    await form.getByRole('button', { name: 'Додати' }).click();
    await expect(page.locator('#staff-email-error')).toContainText('name@example.com');
    await form.getByLabel('E-mail').fill(email);
    await form.getByRole('button', { name: 'Додати' }).click();

    const row = page.getByRole('row').filter({ hasText: email });
    await expect(row).toContainText(hotel.name);
    await expect(row).toContainText('Ще не встановив пароль');
    await row.getByRole('button', { name: 'Заблокувати' }).click();
    await expect(row).toContainText('Заблокований');
    await row.getByRole('button', { name: 'Розблокувати' }).click();
    await expect(row).toContainText('Активний');
  });

  test('builds reports for a period and downloads them as CSV', async ({ page }) => {
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.getByRole('link', { name: 'Звіти' }).first().click();
    await expect(page.getByTestId('hotel-report')).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-csv').click()]);
    expect(download.suggestedFilename()).toMatch(/^report-hotels-\d{4}-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}\.csv$/);
    await page.getByRole('tab', { name: 'За працівниками' }).click();
    await expect(page.getByTestId('receptionist-report')).toBeVisible();
    const [people] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-csv').click()]);
    expect(people.suggestedFilename()).toContain('report-receptionists');
  });

  test('creates a hotel with a room that guests can then find', async ({ page }) => {
    const name = `QA Новий ${Date.now().toString(36)}`;
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto('/admin/hotels');
    await page.getByRole('button', { name: 'Новий готель' }).click();
    const form = page.getByTestId('hotel-form');
    await form.getByLabel('Назва готелю').fill(name);
    await form.getByLabel('Місто').fill('Ужгород');
    await form.getByLabel('Адреса').fill('вул. Корзо, 3');
    await form.getByLabel('Wi-Fi').check();
    await form.getByRole('button', { name: 'Створити готель' }).click();
    await expect(page.getByRole('heading', { name })).toBeVisible();
    await page.getByRole('button', { name: 'Додати номер' }).click();
    const room = page.getByTestId('room-form');
    await room.getByLabel('Номер кімнати').fill('11');
    await room.getByLabel('Назва номера').fill('Затишний стандарт');
    await room.getByLabel('Ціна за ніч').fill('1999');
    await room.getByRole('button', { name: 'Зберегти' }).click();
    await expect(page.getByTestId('rooms-table')).toContainText('Затишний стандарт');

    await page.goto(`/hotels?q=${encodeURIComponent(name)}`);
    await expect(page.getByTestId('hotel-card').filter({ hasText: name })).toContainText('1 999');
  });
});
