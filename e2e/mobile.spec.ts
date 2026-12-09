import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { expectNoAiWord, login } from './helpers';

const DIR = process.env.SHOT_DIR || 'e2e/screenshots';
fs.mkdirSync(DIR, { recursive: true });
/** Full-page screenshot once the page has settled. Streaming pages can still be growing right after goto(), which makes Chromium refuse the capture. */
async function shot(page: Page, name: string) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  for (let attempt = 0; ; attempt++) {
    try { return await page.screenshot({ path: `${DIR}/${name}.png`, fullPage: true, animations: 'disabled' }); }
    catch (e) { if (attempt >= 2) throw e; await page.waitForTimeout(500); }
  }
}

test('mobile: homepage', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expectNoAiWord(page);
  await shot(page, '01-home-mobile');
});

test('mobile: search results and developer card', async ({ page }) => {
  await page.goto('/search?q=Hire%20Angular%20developer%204%20years');
  await expect(page.locator('.dev-card').first()).toBeVisible();
  await shot(page, '02-search-mobile');
});

test('mobile: technology landing page', async ({ page }) => {
  await page.goto('/hire/angular');
  await shot(page, '03-landing-angular-mobile');
});

test('mobile: developer profile as a client and chat', async ({ page }) => {
  await login(page, 'client', '/client/shortlist');
  await shot(page, '04-client-shortlist-mobile');
  await page.goto('/client/chats');
  await page.locator('.thread-list a').first().click();
  await shot(page, '05-client-chat-mobile');
});

test('mobile: company developers and billing', async ({ page }) => {
  await login(page, 'company', '/company/developers');
  await shot(page, '06-company-developers-mobile');
  await page.goto('/company/billing');
  await shot(page, '07-company-billing-mobile');
});

test('mobile: admin dashboard and skills', async ({ page }) => {
  await login(page, 'admin', '/admin');
  await shot(page, '08-admin-dashboard-mobile');
  await page.goto('/admin/skills');
  await shot(page, '09-admin-skills-mobile');
});

test('mobile: company signup', async ({ page }) => {
  await page.goto('/signup/company');
  await shot(page, '11-signup-company-mobile');
});

test('contact page fits a phone and shows the form before the side box', async ({ page }) => {
  await page.goto('/contact');
  await expect(page.locator('h1')).toHaveText('Contact us');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const form = await page.locator('.ct-form-card').boundingBox();
  const side = await page.locator('.ct-side-box').boundingBox();
  expect(form!.y).toBeLessThan(side!.y);
});
