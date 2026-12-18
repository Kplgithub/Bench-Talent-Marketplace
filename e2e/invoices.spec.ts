import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { ADMIN, expectNoAiWord, login } from './helpers';

/** GST invoices: popup with the tax breakup, PDF download, "Email me", and buyer GST details. */

test('company downloads a GST invoice PDF, emails it and saves its GSTIN', async ({ page }) => {
  await login(page, 'company', '/company/billing');
  await page.goto('/company/billing');
  const invoices = page.locator('section', { has: page.getByRole('heading', { name: 'Invoices', exact: true }) });
  await expect(invoices).toContainText('INV-');

  await invoices.getByRole('button', { name: 'View' }).first().click();
  const modal = page.getByRole('dialog');
  await expect(modal).toContainText('Taxable value');
  await expect(modal).toContainText(/IGST|CGST/);
  await expect(modal).toContainText('Place of supply');

  const [download] = await Promise.all([page.waitForEvent('download'), modal.getByRole('link', { name: 'Download PDF' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^INV-\d{4}-\d{5}\.pdf$/);
  const file = await download.path();
  expect(fs.readFileSync(file!).subarray(0, 5).toString()).toBe('%PDF-');

  await modal.getByRole('button', { name: 'Email me the PDF' }).click();
  await expect(modal).toContainText('Sent to priya@nimbus.example.com');
  await modal.getByRole('button', { name: 'Close' }).click();

  const form = page.locator('form', { has: page.getByRole('heading', { name: 'GST details for invoices' }) });
  await form.getByLabel('GSTIN').fill('12345');
  await form.getByRole('button', { name: 'Save GST details' }).click();
  await expect(form).toContainText('does not look right');
  await form.getByLabel('GSTIN').fill('29ABCDE1234F1Z5');
  await expect(form.getByLabel('State')).toHaveValue('29');
  await form.getByLabel('Billing address').fill('MG Road, Bengaluru');
  await form.getByRole('button', { name: 'Save GST details' }).click();
  await expect(form).toContainText('Saved.');
  await page.reload();
  await expect(page.getByLabel('GSTIN')).toHaveValue('29ABCDE1234F1Z5');
  await expectNoAiWord(page);
});

test('client settings list the client invoices with GST details form', async ({ page }) => {
  await login(page, 'client', '/client/settings');
  await page.goto('/client/settings');
  await expect(page.getByRole('heading', { name: 'Invoices', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'GST details for invoices' })).toBeVisible();
  await expectNoAiWord(page);
});

test('admin sets the seller GST details and can download any invoice', async ({ page }) => {
  await login(page, 'admin');
  await page.goto(`${ADMIN}/admin/billing`);
  const form = page.locator('form', { has: page.getByRole('heading', { name: 'Invoice details' }) });
  await form.getByLabel('Legal business name').fill('Unbench Technologies Pvt Ltd');
  await form.getByLabel('GSTIN').fill('27AAACU1234F1Z5');
  await expect(form.getByLabel('State')).toHaveValue('27');
  await form.getByRole('button', { name: 'Save invoice details' }).click();
  await expect(form).toContainText('Saved.');
  const pdf = page.getByRole('link', { name: 'PDF' }).first();
  await expect(pdf).toHaveAttribute('href', /\/api\/admin\/billing\/invoices\/.+\/pdf$/);
  await expectNoAiWord(page);
});
