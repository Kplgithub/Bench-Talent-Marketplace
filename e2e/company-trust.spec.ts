import { expect, test } from '@playwright/test';
import { expectNoAiWord, ADMIN, USERS } from './helpers';

/** Kestrel Digital is approved but not verified in the seed, and verification is free by default. */
const KESTREL = { email: 'amit@kestrel.example.com', password: 'Demo@12345' };
const GST = '24AAACK1234M1ZR';
const CIN = 'U72900GJ2018PTC101234';

async function loginAs(page: import('@playwright/test').Page, base: string, u: { email: string; password: string }, next: string) {
  await page.goto(`${base}/login?next=${encodeURIComponent(next)}`);
  await page.fill('input[name=email]', u.email);
  await page.fill('input[name=password]', u.password);
  await page.press('input[name=password]', 'Enter');
  await page.waitForURL((x) => !x.pathname.startsWith('/login'));
}

test.describe.serial('company trust badge (GST and CIN)', () => {
  test('visitor sees "Not verified yet" before the check', async ({ page }) => {
    await page.goto('/companies/kestrel-digital');
    await expect(page.locator('#trust')).toContainText('Not verified yet');
    await expect(page.locator('.co-hero-badges')).not.toContainText('Verified company');
  });

  test('company enters GST and CIN, wrong numbers are refused, then uploads the certificate', async ({ page }) => {
    await loginAs(page, '', KESTREL, '/company/profile');
    await page.goto('/company/profile');
    await expect(page.getByRole('heading', { name: /Verify your company/ })).toBeVisible();
    await page.fill('#vf-gst', '24AAACK1234M1Z1');
    await page.getByRole('button', { name: /Upload document/ }).click();
    await expect(page.locator('.form-error')).toContainText('valid 15 character GST number');
    await page.fill('#vf-gst', GST.toLowerCase());
    await page.fill('#vf-cin', CIN);
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: /Upload document/ }).click();
    await (await chooser).setFiles({ name: 'gst-certificate.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 gst certificate') });
    await expect(page.locator('.form-success')).toContainText('Document received');
    await expect(page.locator('.notice')).toContainText('Waiting for review');
  });

  test('admin sees GST and CIN in the queue and approves', async ({ page }) => {
    await loginAs(page, ADMIN, USERS.admin, '/admin/verifications');
    await page.goto(ADMIN + '/admin/verifications');
    const row = page.locator('tr', { hasText: 'Kestrel Digital' }).first();
    await expect(row).toContainText(GST);
    await expect(row).toContainText(CIN);
    await expect(row).toContainText('gst-certificate.pdf');
    await row.getByRole('button', { name: 'Approve' }).click();
    await expect(page.locator('tr', { hasText: 'Kestrel Digital' }).first().getByRole('button', { name: 'Remove badge' })).toBeVisible();
  });

  test('visitor sees the Verified badge and what was checked, never the numbers', async ({ page }) => {
    // The company page is cached for a minute.
    await expect(async () => {
      await page.goto('/companies/kestrel-digital');
      await expect(page.locator('.co-hero-badges')).toContainText('Verified company', { timeout: 1000 });
    }).toPass({ timeout: 90000, intervals: [3000] });
    const trust = page.locator('#trust');
    for (const t of ['Verified company', 'GST registration checked', 'Company registration (CIN) checked', 'Registration documents checked', 'Registration numbers are kept private']) await expect(trust).toContainText(t);
    const html = await page.content();
    expect(html).not.toContain(GST);
    expect(html).not.toContain(CIN);
    await page.locator('.co-hero-badges a', { hasText: 'Verified company' }).click();
    await expect(page).toHaveURL(/#trust$/);
    await expectNoAiWord(page);
  });

  test('the company sees its own numbers after approval', async ({ page }) => {
    await loginAs(page, '', KESTREL, '/company/profile');
    await page.goto('/company/profile');
    await expect(page.getByText('Your company is verified')).toBeVisible();
    await expect(page.getByText(`GST: ${GST}`)).toBeVisible();
  });
});
