import { test, expect } from '@playwright/test';
import { expectNoAiWord } from './helpers';

test.describe('client reviews and pricing calculator', () => {
  test('homepage shows approved client reviews with a link to all reviews', async ({ page }) => {
    await page.goto('/');
    const section = page.locator('.h-reviews');
    await section.scrollIntoViewIfNeeded();
    await expect(section).toBeVisible({ timeout: 15000 });
    if (await section.locator('.h-reviews-empty').count() === 0) {
      await expect(section.locator('.rv-card').first()).toBeVisible();
      await expect(section.locator('.h-reviews-sum')).toContainText('out of 5');
      await section.getByRole('link', { name: 'Read all client reviews' }).click();
      await page.waitForURL(/\/reviews$/);
    }
  });

  test('reviews page: summary, star filter, empty filter message, no "AI"', async ({ page }) => {
    await page.goto('/reviews');
    await expect(page.locator('h1')).toHaveText('Client reviews');
    await expectNoAiWord(page);
    const cards = page.locator('.rv-card');
    const n = await cards.count();
    if (n === 0) {
      await expect(page.locator('.rvp-empty')).toContainText('No reviews yet');
      return;
    }
    await expect(page.locator('.rvp-summary')).toContainText('out of 5');
    await page.locator('.rvp-filter a', { hasText: /^5 star/ }).click();
    await page.waitForURL(/rating=5/);
    const fives = page.locator('.rv-card');
    for (let i = 0; i < await fives.count(); i++) await expect(fives.nth(i).locator('.stars')).toHaveAttribute('aria-label', '5.0 out of 5');
    expect(await page.locator('meta[name="robots"]').getAttribute('content')).toMatch(/noindex/);
    // A star level with no reviews shows a friendly message, not a blank page.
    const empty = page.locator('.rvp-filter a', { hasText: /\(0\)$/ }).first();
    if (await empty.count()) {
      await empty.click();
      await expect(page.locator('.rvp-none')).toContainText('See all reviews');
    }
  });

  test('pricing page is back, with the calculator: 5 developers for 3 months', async ({ page }) => {
    const res = await page.goto('/pricing');
    expect(res?.status()).toBe(200);
    await expectNoAiWord(page);
    const site = await (await page.request.get('/api/public/site')).json();
    const fee = site.pricing.hireFeePaise / 100;
    const gst = site.pricing.gstPercent;
    await page.fill('#pc-rate', '100000');
    await page.fill('#pc-tax', '18');
    await page.locator('.pc-presets[aria-label="Quick pick: developers"] button', { hasText: '5' }).click();
    await page.locator('.pc-presets[aria-label="Quick pick: months"] button', { hasText: '3' }).click();
    // 5 x 1,00,000 x 3 = 15,00,000 + 18% = 17,70,000; plus 5 hiring fees and their GST.
    const feeTotal = 5 * fee * (1 + gst / 100);
    const total = Math.round(1770000 + feeTotal);
    const text = await page.getByTestId('pc-total').innerText();
    expect(Number(text.replace(/[^\d.]/g, ''))).toBeCloseTo(total, 0);
    await expect(page.locator('.pc-result')).toContainText('5 developers for 3 months');
    // Clearing a box while typing does not break the total.
    await page.fill('#pc-devs', '');
    await expect(page.getByTestId('pc-total')).not.toHaveText('');
    await page.fill('#pc-devs', '2');
    await expect(page.locator('.pc-result')).toContainText('2 developers for 3 months');
  });
});
