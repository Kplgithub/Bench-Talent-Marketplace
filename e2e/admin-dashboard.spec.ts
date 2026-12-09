import { expect, test } from '@playwright/test';
import { expectNoAiWord, login } from './helpers';

test.describe('admin panel', () => {
  test('dashboard shows grouped menu, charts and the action list', async ({ page }) => {
    await login(page, 'admin', '/admin');
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
    for (const h of ['Sign-ups per day', 'Searches per day', 'Payments and refunds per month', 'Needs your action', 'Companies by status', 'Developers by status', 'Top searches']) {
      await expect(page.getByRole('heading', { name: h })).toBeVisible();
    }
    const side = page.locator('.adm-side');
    if (await side.isVisible()) {
      for (const g of ['Overview', 'Marketplace', 'Reviews', 'Payments', 'Website', 'Settings']) await expect(side.locator('.adm-group-name', { hasText: g })).toBeVisible();
    }
    await expectNoAiWord(page);
  });

  test('developer and client detail pages open from the lists', async ({ page }) => {
    await login(page, 'admin', '/admin/developers');
    await page.locator('table a[href^="/admin/developers/"]').first().click();
    await expect(page.getByRole('heading', { name: 'Skills' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Detail requests/ })).toBeVisible();
    await page.goto('/admin/clients');
    await page.locator('table a[href^="/admin/clients/"]').first().click();
    await expect(page.getByRole('heading', { name: /Shortlist/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Reviews written/ })).toBeVisible();
  });

  test('company detail shows activity, review sites and chats', async ({ page }) => {
    await login(page, 'admin', '/admin/companies');
    await page.locator('table a[href^="/admin/companies/"]').first().click();
    await expect(page.getByText('Shown in search')).toBeVisible();
    await expect(page.getByRole('heading', { name: /Review sites \(/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Chats \(/ })).toBeVisible();
  });
});
