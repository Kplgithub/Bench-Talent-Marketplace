import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { expectNoAiWord, login, ADMIN } from './helpers';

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

test('mobile: how it works page fits the screen', async ({ page }) => {
  await page.goto('/how-it-works');
  await expect(page.locator('.hiw > section')).toHaveCount(12);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await expectNoAiWord(page);
  await shot(page, '12-how-it-works-mobile');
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
  await page.goto(ADMIN + '/admin/skills');
  await shot(page, '09-admin-skills-mobile');
});

test('mobile: company signup', async ({ page }) => {
  await page.goto('/signup/company');
  await shot(page, '11-signup-company-mobile');
});

test('mobile: for companies page fits the screen', async ({ page }) => {
  await page.goto('/for-companies');
  await expect(page.locator('.fc > section')).toHaveCount(18);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await page.locator('.fc-cta a', { hasText: 'Create company account' }).click();
  await page.waitForURL(/\/signup\/company/);
});

test('mobile: company sets interview times, client books a slot in the chat (test logins)', async ({ page, browser }) => {
  const signIn = async (p: Page, email: string, password: string) => {
    await p.goto('/login');
    await p.fill('input[name=email]', email);
    await p.fill('input[name=password]', password);
    await p.press('input[name=password]', 'Enter');
    await p.waitForURL((u) => !u.pathname.startsWith('/login'));
  };
  await signIn(page, 'sanjay@codevista.example.com', 'Codevista@2026');
  await page.goto('/company/developers');
  await page.getByText('Aman Tiwari').first().click();
  const hours = page.locator('.iv-hours');
  await expect(hours).toContainText('Interview times');
  await expect(hours.locator('input[type=checkbox]').first()).toBeChecked();
  await hours.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await hours.screenshot({ path: `${DIR}/20-company-interview-times-mobile.png` });

  const ctx = await browser.newContext({ ...test.info().project.use, timezoneId: 'Asia/Kolkata' });
  const client = await ctx.newPage();
  await signIn(client, 'aditi@brightcart.example.com', 'Brightcart@2026');
  await client.goto('/client/chats');
  await client.getByText('Aman Tiwari').first().click();
  await client.getByRole('button', { name: /schedule interview/i }).click();
  const modal = client.locator('.iv-modal');
  await expect(modal.locator('.iv-slots button').first()).toBeVisible();
  await modal.locator('.iv-slots button').nth(2).click();
  await modal.getByRole('button', { name: 'Create link' }).click();
  expect(await client.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await expectNoAiWord(client);
  await modal.screenshot({ path: `${DIR}/21-client-book-interview-mobile.png` });
  await modal.getByRole('button', { name: 'Book interview' }).click();
  const card = client.locator('.interview-card').last();
  await expect(card).toContainText('Interview scheduled');
  await expect(card).toContainText('45 min');
  await card.scrollIntoViewIfNeeded();
  await client.screenshot({ path: `${DIR}/22-client-interview-card-mobile.png` });
  await ctx.close();
});
