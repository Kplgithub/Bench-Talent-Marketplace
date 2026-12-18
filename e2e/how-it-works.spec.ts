import { test, expect } from '@playwright/test';
import { expectNoAiWord } from './helpers';

test('how it works: thirteen sections (with the replacement guarantee), photos load, chooser and FAQ work', async ({ page }) => {
  await page.goto('/how-it-works');
  await expect(page.locator('h1')).toContainText('From a search to a developer');
  await expect(page.locator('.hiw > section')).toHaveCount(13);
  await expectNoAiWord(page);

  // Every photo loads once scrolled into view
  const photos = page.locator('.hiw-photo img');
  await expect(photos).toHaveCount(9);
  for (const img of await photos.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  }

  // Chooser jumps to each side's steps
  await page.locator('a.hiw-choice[href="#for-companies"]').click();
  await expect(page).toHaveURL(/#for-companies$/);
  await expect(page.locator('#for-companies h2')).toBeInViewport();

  // FAQ opens
  const faq = page.locator('.hiw-faq details').first();
  await faq.locator('summary').click();
  await expect(faq.locator('p')).toBeVisible();

  // FAQ structured data is present
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.some((t) => t.includes('FAQPage'))).toBe(true);

  // Calls to action lead to search and company signup
  await page.locator('.hiw-cta a', { hasText: 'Start a search' }).click();
  await page.waitForURL(/\/search/);
});
