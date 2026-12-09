import { expect, test } from '@playwright/test';

test('company search suggests companies with rating from 3 letters', async ({ page, request }) => {
  expect((await (await request.get('/api/public/companies/suggest?q=ni')).json()).companies).toHaveLength(0);
  const r = await (await request.get('/api/public/companies/suggest?q=nim')).json();
  expect(r.companies[0]).toMatchObject({ name: 'Nimbus Softworks', slug: 'nimbus-softworks' });
  expect(typeof r.companies[0].reviews).toBe('number');

  await page.goto('/companies');
  const box = page.locator('main').getByRole('combobox', { name: 'Search companies' });
  await box.fill('nim');
  const option = page.getByRole('option', { name: /Nimbus Softworks/ });
  await expect(option).toBeVisible();
  await expect(option).toContainText(/review/);
  await box.press('ArrowDown');
  await box.press('Enter');
  await page.waitForURL(/\/companies\/nimbus-softworks/);
});
