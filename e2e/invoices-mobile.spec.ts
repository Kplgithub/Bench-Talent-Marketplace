import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { ADMIN, login } from './helpers';

/** Phone screenshots of the invoice screens (Pixel 7). */
const OUT = process.env.SHOT_DIR || 'e2e/.results/gst-invoice';
fs.mkdirSync(OUT, { recursive: true });

async function noSideScroll(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over).toBeLessThanOrEqual(1);
}

test('company invoices on a phone', async ({ page }) => {
  await login(page, 'company', '/company/billing');
  await page.goto('/company/billing');
  const invoices = page.locator('section', { has: page.getByRole('heading', { name: 'Invoices', exact: true }) });
  await invoices.scrollIntoViewIfNeeded();
  await noSideScroll(page);
  await invoices.screenshot({ path: `${OUT}/company-invoices-m.png` });
  await page.locator('form', { has: page.getByRole('heading', { name: 'GST details for invoices' }) }).screenshot({ path: `${OUT}/company-gst-details-m.png` });
  await invoices.getByRole('button', { name: 'View' }).first().click();
  await expect(page.getByRole('dialog')).toContainText('Taxable value');
  await noSideScroll(page);
  await page.screenshot({ path: `${OUT}/company-invoice-popup-m.png` });
});

test('client invoices on a phone', async ({ page }) => {
  await login(page, 'client', '/client/settings');
  await page.goto('/client/settings#invoices');
  await noSideScroll(page);
  await page.locator('#invoices').screenshot({ path: `${OUT}/client-invoices-m.png` });
});

test('admin invoice details on a phone', async ({ page }) => {
  await login(page, 'admin');
  await page.goto(`${ADMIN}/admin/billing`);
  const form = page.locator('form', { has: page.getByRole('heading', { name: 'Invoice details' }) });
  await form.scrollIntoViewIfNeeded();
  await noSideScroll(page);
  await form.screenshot({ path: `${OUT}/admin-invoice-details-m.png` });
});
