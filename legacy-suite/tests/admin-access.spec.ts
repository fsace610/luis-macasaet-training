import { test, expect } from '@playwright/test';
import { authFile } from '../../tests/fixtures';

test.use({ storageState: authFile('customer') });

test('customer is kept out of the admin users page', async ({ page }) => {
  await page.goto('/admin/users');
  await expect(page).toHaveURL(/\/auth\/login$/);
  await expect(page.getByTestId('login-form')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Users' })).toHaveCount(0);
});
