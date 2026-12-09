import { test, expect } from '@playwright/test';

test('for companies page: 18 sections, real photos, FAQ and signup link', async ({ page }) => {
  await page.goto('/for-companies');
  await expect(page.locator('h1')).toHaveText('Turn your bench into billable projects');
  await expect(page.locator('.fc > section')).toHaveCount(18);

  // Every photo loads once scrolled into view.
  const photos = page.locator('img.fc-photo');
  await expect(photos).toHaveCount(8);
  for (let i = 0; i < 8; i++) {
    const img = photos.nth(i);
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  }

  // The site never shows the word "AI".
  const text = await page.locator('main, .fc').first().innerText();
  expect(text).not.toMatch(/\bAI\b/);

  // Refund percent comes from the admin billing settings.
  await expect(page.locator('.fc-strip')).toContainText('% auto refund');

  const faq = page.locator('.fc .faq details').first();
  await faq.locator('summary').click();
  await expect(faq.locator('.answer')).toBeVisible();

  await page.locator('.fc-hero a', { hasText: 'List your bench free' }).click();
  await page.waitForURL(/\/signup\/company/);
  await expect(page.locator('#companyName')).toBeVisible({ timeout: 15000 });
});
