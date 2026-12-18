import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { login, ADMIN } from './helpers';

// The homepage caches its data for up to a minute, so reload until the change shows.
async function onHome(page: Page, check: () => Promise<void>) {
  await expect(async () => { await page.goto('/'); await check(); }).toPass({ timeout: 90_000, intervals: [5_000] });
}

const PNG = path.join(__dirname, '../apps/web/public/icons/review/designrush.png');

test.setTimeout(300_000);

test('admin adds, hides and deletes a homepage logo; homepage shows it with the heading', async ({ page }) => {
  await login(page, 'admin', '/admin/homepage-logos');
  await expect(page.getByRole('heading', { name: 'Homepage logos' })).toBeVisible();
  // Remove anything a stopped earlier run left behind.
  const before = await (await page.request.get(ADMIN + '/api/admin/homepage-logos')).json();
  for (const l of before.logos.filter((x: any) => x.name === 'Test Logo Co')) await page.request.delete(ADMIN + `/api/admin/homepage-logos/${l.id}`);
  await page.reload();

  // An SVG or other file is refused.
  const bad = await page.request.post(ADMIN + '/api/admin/homepage-logos', { multipart: { name: 'Bad', file: { name: 'x.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>') } } });
  expect(bad.status()).toBe(400);

  await page.fill('#hl-heading', 'Companies that trust BenchHire');
  await page.getByRole('button', { name: 'Save heading' }).click();
  await expect(page.getByText('Heading saved.')).toBeVisible();

  await page.fill('#hl-name', 'Test Logo Co');
  await page.fill('#hl-link', 'https://example.com/');
  await page.setInputFiles('#hl-file', PNG);
  await page.getByRole('button', { name: 'Add logo' }).click();
  await expect(page.getByText('Logo added.')).toBeVisible();
  const row = page.getByTestId('homepage-logo').filter({ has: page.locator('input[value="Test Logo Co"]') });
  await expect(row).toBeVisible();

  await onHome(page, async () => {
    await expect(page.locator('.h-wall-title')).toHaveText('Companies that trust BenchHire', { timeout: 1000 });
    const logo = page.locator('.h-wall img[alt="Test Logo Co"]');
    await logo.scrollIntoViewIfNeeded({ timeout: 1000 });
    await expect.poll(() => logo.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth), { timeout: 3000 }).toBeGreaterThan(0);
  });
  await expect(page.locator('.h-wall a[title="Test Logo Co"]')).toHaveAttribute('href', 'https://example.com/');

  // Hidden logos leave the homepage.
  await page.goto(ADMIN + '/admin/homepage-logos');
  await row.locator('input[name=visible]').uncheck();
  await row.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Logo saved.')).toBeVisible();
  await onHome(page, () => expect(page.locator('.h-wall img[alt="Test Logo Co"]')).toHaveCount(0, { timeout: 1000 }));

  // Clean up: delete the logo and reset the heading.
  await page.goto(ADMIN + '/admin/homepage-logos');
  page.once('dialog', (d) => d.accept());
  await row.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Logo deleted.')).toBeVisible();
  await expect(row).toHaveCount(0);
  await page.fill('#hl-heading', '');
  await page.getByRole('button', { name: 'Save heading' }).click();
  await expect(page.getByText('Heading saved.')).toBeVisible();
  expect((await (await page.request.get(ADMIN + '/api/admin/homepage-logos')).json()).heading).toBe('Some of the companies on BenchHire');
});
