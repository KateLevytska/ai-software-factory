import { expect, test, type Page } from '@playwright/test';
import { PASSWORD, apiContext, call, stay } from '../support/api-client.ts';
import { World } from '../support/world.ts';

async function signIn(page: Page, email: string) {
  await page.getByLabel('E-mail').fill(email);
  await page.getByRole('textbox', { name: 'Пароль' }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Увійти', exact: true }).click();
}

test.describe('finding and booking a room', () => {
  test('a visitor finds a hotel, books a room after signing in and comes back to the same hotel and dates; the desk confirms it', async ({
    page,
  }) => {
    const world = new World(await apiContext());
    const hotel = await world.hotel({ prices: [2200, 3500] });
    const desk = await world.receptionist(hotel.id);
    const customer = await world.customer();
    const dates = stay(25, 3);

    // The hotel list: search by the hotel's name; the card links to its page keeping the dates and guests.
    await page.goto(`/hotels?checkIn=${dates.checkIn}&checkOut=${dates.checkOut}&guests=2`);
    await page.getByLabel('Місто або готель').fill(hotel.name);
    await page.getByRole('button', { name: 'Знайти' }).click();
    const card = page.getByTestId('hotel-card').filter({ hasText: hotel.name });
    await expect(card).toHaveCount(1);
    await expect(card.getByTestId('price-from')).toHaveText(/^2\s200 ₴ за ніч$/);
    await card.getByRole('link', { name: hotel.name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/hotels/${hotel.id}\\?.*checkIn=${dates.checkIn}`));

    // Free rooms with the price per night and for the stay; the details open in a dialog with a Book button.
    const room = page.getByTestId('room-card').first();
    await expect(room.getByTestId('room-price-night')).toContainText('за ніч');
    await expect(room.getByTestId('room-price-stay')).toContainText('за 3 ночі');
    await room.getByRole('button', { name: 'Деталі номера' }).last().click();
    await page.getByTestId('book-button').click();

    // Signing in brings the visitor back to the same hotel, dates and room.
    await expect(page).toHaveURL(/\/login\?returnUrl=/);
    await signIn(page, customer.email);
    await expect(page).toHaveURL(new RegExp(`/hotels/${hotel.id}\\?.*checkIn=${dates.checkIn}.*book=1`));
    await expect(page.getByTestId('book-form')).toBeVisible();
    await expect(page.getByTestId('book-total')).toContainText('6');
    await page.getByTestId('book-form').getByRole('button', { name: 'Забронювати' }).click();

    // My bookings: it waits for the hotel.
    await expect(page).toHaveURL(/\/profile\/bookings/);
    const booking = page.getByTestId('booking-card').filter({ hasText: hotel.name });
    await expect(booking.getByTestId('status')).toHaveText('Очікує підтвердження');

    // The receptionist sees it on the desk and confirms it.
    await page.getByRole('button', { name: 'Вийти' }).click();
    await page.goto('/login');
    await signIn(page, desk.email);
    await expect(page).toHaveURL(/\/desk$/);
    await expect(page.getByTestId('bell-count')).toHaveText('1');
    const deskCard = page.getByTestId('booking-card').filter({ hasText: 'Олена Тестова' });
    await deskCard.getByRole('button', { name: 'Підтвердити' }).click();
    await expect(deskCard.getByTestId('status')).toHaveText('Підтверджено');

    // The customer is told by the bell and sees the new state.
    await page.getByRole('button', { name: 'Вийти' }).click();
    await page.goto('/login');
    await signIn(page, customer.email);
    await expect(page.getByTestId('bell-count')).toHaveText('1');
    await page.getByTestId('bell').click();
    await expect(page.getByText('Бронювання підтверджено').first()).toBeVisible();
    await expect(page.getByTestId('booking-card').filter({ hasText: hotel.name }).getByTestId('status')).toHaveText(
      'Підтверджено',
    );
  });

  test('a customer without a phone is asked for one when booking', async ({ page }) => {
    const world = new World(await apiContext());
    const hotel = await world.hotel();
    const customer = await world.customer({ phone: null });
    const dates = stay(35, 2);
    await page.goto('/login');
    await signIn(page, customer.email);
    await expect(page).toHaveURL(/\/profile\/bookings/);
    await page.goto(`/hotels/${hotel.id}?checkIn=${dates.checkIn}&checkOut=${dates.checkOut}&guests=1`);
    await page.getByTestId('room-card').first().getByRole('button', { name: 'Деталі номера' }).last().click();
    await page.getByTestId('book-button').click();
    const form = page.getByTestId('book-form');
    await form.getByRole('button', { name: 'Забронювати' }).click();
    await expect(page.locator('#book-phone-error')).toContainText('телефон');
    await form.getByLabel('Телефон').fill('+380931112233');
    await form.getByRole('button', { name: 'Забронювати' }).click();
    await expect(page).toHaveURL(/\/profile\/bookings/);
    await page.goto('/profile');
    await expect(page.getByLabel('Телефон')).toHaveValue('+380931112233');
  });

  test('a rejected booking shows the reason; a customer cancels an upcoming booking', async ({ page }) => {
    const api = await apiContext();
    const world = new World(api);
    const hotel = await world.hotel();
    const desk = await world.receptionist(hotel.id);
    const customer = await world.customer();
    const rejected = await call(api, 'POST', '/bookings', {
      token: customer.token,
      data: { roomId: hotel.rooms[0]!.id, ...stay(40, 1), guests: 1 },
    });
    await call(api, 'POST', `/desk/bookings/${rejected.json.id}/reject`, {
      token: desk.token,
      data: { reason: 'Номер на ремонті' },
    });
    await call(api, 'POST', '/bookings', {
      token: customer.token,
      data: { roomId: hotel.rooms[1]!.id, ...stay(45, 2), guests: 1 },
    });

    await page.goto('/login');
    await signIn(page, customer.email);
    const upcoming = page.getByTestId('booking-card').filter({ hasText: hotel.name });
    await expect(upcoming).toHaveCount(1);
    await upcoming.getByRole('button', { name: 'Скасувати' }).click();
    await page.getByRole('button', { name: 'Скасувати бронювання' }).click();
    await expect(page.getByText('Бронювання скасовано').first()).toBeVisible();

    await page.getByRole('tab', { name: /Скасовані/ }).click();
    await expect(page.getByTestId('rejection-reason')).toContainText('Номер на ремонті');
    await expect(page.getByTestId('booking-card').filter({ hasText: hotel.name })).toHaveCount(2);
  });
});
