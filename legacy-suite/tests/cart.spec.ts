import { test, expect, Page } from '@playwright/test';
import { authFile } from '../../tests/fixtures';

const apiCall = (page: Page, method: string, path: RegExp) =>
  page.waitForResponse((res) => res.request().method() === method && path.test(new URL(res.url()).pathname));

async function addFirstProductToCart(page: Page): Promise<string> {
  await page.goto('/');
  const first = page.getByTestId('product-name').first();
  const name = (await first.textContent())!.trim();

  const product = apiCall(page, 'GET', /^\/products\/[^/]+$/);
  await first.click();
  expect((await product).status()).toBe(200);
  await expect(page.getByTestId('product-name')).toHaveText(name);

  const added = apiCall(page, 'POST', /^\/carts\/[^/]+$/);
  await page.getByTestId('add-to-cart').click();
  expect((await added).status()).toBe(200);
  await expect(page.getByTestId('cart-quantity')).toHaveText('1');
  return name;
}

test('guest adds a product to the cart', async ({ page }) => {
  await addFirstProductToCart(page);
});

test.describe('as the customer', () => {
  test.use({ storageState: authFile('customer') });

  test('customer adds a product to the cart', async ({ page }) => {
    await addFirstProductToCart(page);
    await expect(page.getByTestId('nav-menu')).toBeVisible();
  });
});

test('cart page lists the product', async ({ page }) => {
  const name = await addFirstProductToCart(page);
  await page.goto('/checkout');
  await expect(page.getByTestId('product-title')).toHaveCount(1);
  await expect(page.getByTestId('product-title')).toContainText(name);
  await expect(page.getByTestId('product-quantity')).toHaveValue('1');
});
