import { expect, test } from '@playwright/test';
import path from 'node:path';
import { login, USERS, ADMIN } from './helpers';

const PNG = path.join(__dirname, '../apps/web/public/icons/review/designrush.png');

test('admin ticks which companies show on the homepage logo strip', async ({ page, browser }) => {
  // The company uploads a logo first: only companies with a logo can be picked.
  const ctx = await browser.newContext();
  const co = await ctx.newPage();
  await co.request.post('/api/auth/login', { data: USERS.company });
  expect((await co.request.post('/api/company/me/logo', { multipart: { file: { name: 'logo.png', mimeType: 'image/png', buffer: require('node:fs').readFileSync(PNG) } } })).ok()).toBeTruthy();
  await ctx.close();

  await login(page, 'admin', '/admin/companies?status=approved');
  const row = page.locator('tr', { hasText: 'Nimbus Softworks' });
  const box = row.getByRole('checkbox', { name: /show nimbus softworks on the homepage/i });
  await expect(box).not.toBeChecked();
  // Wait for the save to finish before leaving the page, or the list below can load before it lands.
  const saved = page.waitForResponse((r) => r.request().method() !== 'GET' && r.url().includes('/api/admin/companies/'));
  await box.check();
  await expect(box).toBeChecked();
  expect((await saved).ok()).toBeTruthy();
  expect((await saved).ok()).toBeTruthy();
  await page.goto(ADMIN + '/admin/companies?homepage=1');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody')).toContainText('Nimbus Softworks');

  const home = await (await page.request.get('/api/public/home')).json();
  expect(home.wallCompanies.map((c: any) => c.name)).toEqual(['Nimbus Softworks']);
  const mono = await page.request.get('/api/public/companies/nimbus-softworks/logo?v=mono');
  expect(mono.headers()['content-type']).toBe('image/png');

  // A company without a logo cannot be ticked.
  const companies = await (await page.request.get(ADMIN + '/api/admin/companies?status=approved')).json();
  const noLogo = companies.companies.find((c: any) => !c.hasLogo);
  if (noLogo) expect((await page.request.post(ADMIN + `/api/admin/companies/${noLogo.id}/homepage`, { data: { on: true } })).status()).toBe(400);

  // Untick again so other tests see the default strip.
  await page.goto(ADMIN + '/admin/companies?homepage=1');
  await page.getByRole('checkbox', { name: /show nimbus softworks on the homepage/i }).uncheck();
  await expect(page.locator('tbody')).toContainText('No companies match.');
});
