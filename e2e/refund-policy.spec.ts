import { test, expect } from '@playwright/test';
import { expectNoAiWord } from './helpers';

test('refund policy page explains held payments, hires and full refunds', async ({ page, request }) => {
  await page.goto('/refund-policy');
  await expect(page.locator('h1')).toHaveText('Refund Policy');
  await expect(page.locator('.rf-step')).toHaveCount(3);
  for (const t of ['is held by us', 'becomes our fee', 'refunded to you, including GST', 'same account, card or UPI ID', 'hiring fee']) {
    await expect(page.locator('.rf-doc')).toContainText(t);
  }
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /\/refund-policy$/);
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.some((s) => s.includes('FAQPage'))).toBeTruthy();
  expect(ld.some((s) => s.includes('BreadcrumbList'))).toBeTruthy();
  // Contents links jump to their sections.
  const first = page.locator('.rf-toc a').first();
  const id = (await first.getAttribute('href'))!.slice(1);
  await expect(page.locator(`[id="${id}"]`)).toHaveCount(1);
  await expectNoAiWord(page);
  // Linked from the footer and listed in the sitemap.
  await expect(page.locator('footer a[href="/refund-policy"]')).toBeVisible();
  expect(await (await request.get('/sitemap.xml')).text()).toContain('/refund-policy');
});

test('terms no longer promise a 50% refund and point to the refund policy', async ({ page }) => {
  await page.goto('/terms');
  await expect(page.locator('body')).not.toContainText('50%');
  await expect(page.locator('body')).toContainText('Refund Policy');
});
