import { expect, test } from '@playwright/test';

test.describe('on a phone', () => {
  test('the menu opens from the button and leads to the hotels and sign-in', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Знайдіть вільний номер на свої дати' })).toBeVisible();
    await page.getByRole('button', { name: 'Відкрити меню' }).click();
    await page.getByRole('navigation', { name: 'Меню' }).getByRole('link', { name: 'Готелі' }).click();
    await expect(page).toHaveURL(/\/hotels/);
    await expect(page.getByTestId('hotel-card').first()).toBeVisible();
    await page.getByRole('button', { name: 'Відкрити меню' }).click();
    await page.getByRole('navigation', { name: 'Меню' }).getByRole('link', { name: 'Увійти' }).click();
    await expect(page).toHaveURL(/\/login/);
  });
});
