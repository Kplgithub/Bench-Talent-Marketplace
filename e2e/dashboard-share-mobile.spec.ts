import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { expectNoAiWord, login } from './helpers';

/**
 * Company dashboard numbers, shortlist share link, compare and saved-search alert, on a phone.
 * Run after: npm run seed:reset && npm run seed:test-accounts
 */
const SHOTS = process.env.SHOTS_DIR || 'e2e/.results/dashboard-share';
fs.mkdirSync(SHOTS, { recursive: true });
const shot = (name: string) => `${SHOTS}/${name}.png`;

test('company dashboard shows profile views, shortlists and search matches', async ({ page }) => {
  await login(page, 'company');
  await page.goto('/company');
  const box = page.locator('.dash-30');
  await expect(box.getByRole('heading', { name: 'Last 30 days' })).toBeVisible();
  for (const label of ['Profile views', 'Times shortlisted', 'Search matches']) await expect(box).toContainText(label);
  await expect(box.locator('[data-stat=shortlisted] .value')).toHaveText(/^\d+$/);
  await expect(box.getByRole('link', { name: 'Full analytics' })).toHaveAttribute('href', '/company/analytics');
  // No sideways scroll on a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await expectNoAiWord(page);
  await box.scrollIntoViewIfNeeded();
  await page.screenshot({ path: shot('01-company-dashboard-m') });
});

test('client shares the shortlist; the link hides names of the client and the companies; stop sharing turns it off', async ({ page, browser }) => {
  await login(page, 'client');
  await page.goto('/client/shortlist');
  const share = page.locator('.share-sl');
  await expect(share).toContainText('Share with your team');
  if (await share.getByRole('button', { name: 'Stop sharing' }).isVisible()) await share.getByRole('button', { name: 'Stop sharing' }).click();
  await share.getByRole('button', { name: 'Create share link' }).click();
  const input = share.locator('input#share-sl-url');
  await expect(input).toHaveValue(/\/shared\/shortlist\/[A-Za-z0-9_-]{20,}$/);
  const url = new URL(await input.inputValue());
  await share.scrollIntoViewIfNeeded();
  await page.screenshot({ path: shot('02-client-share-link-m') });

  // A teammate opens the link without an account.
  const ctx = await browser.newContext({ ...test.info().project.use });
  const guest = await ctx.newPage();
  await guest.goto(url.pathname);
  await expect(guest.getByRole('heading', { name: 'Developers shortlisted for your team' })).toBeVisible();
  await expect(guest.locator('.dev-card').first()).toBeVisible();
  const body = await guest.locator('main').innerText();
  for (const secret of ['Rahul', 'Bansal', 'rahul@client', 'Nimbus', 'Kestrel', 'Orbit']) expect(body).not.toContain(secret);
  expect(await guest.locator('meta[name=robots]').getAttribute('content')).toMatch(/noindex/);
  expect(await guest.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await expectNoAiWord(guest);
  await guest.screenshot({ path: shot('03-shared-shortlist-guest-m'), fullPage: true });

  // A new link turns the old one off.
  await share.getByRole('button', { name: 'New link' }).click();
  await expect(input).not.toHaveValue(url.href);
  const gone = async (path: string) => { await guest.goto(path); await expect(guest.getByRole('heading', { name: 'Page not found' })).toBeVisible(); await expect(guest.locator('.dev-card')).toHaveCount(0); };
  await gone(url.pathname);
  const url2 = new URL(await input.inputValue());
  await guest.goto(url2.pathname);
  await expect(guest.locator('.dev-card').first()).toBeVisible();
  // Stop sharing turns every link off.
  await share.getByRole('button', { name: 'Stop sharing' }).click();
  await expect(share.getByRole('button', { name: 'Create share link' })).toBeVisible();
  await gone(url2.pathname);
  await ctx.close();
});

test('client compares two shortlisted developers side by side', async ({ page }) => {
  await login(page, 'client');
  await page.goto('/client/shortlist');
  const boxes = page.getByLabel('Compare');
  expect(await boxes.count()).toBeGreaterThanOrEqual(2);
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await page.getByRole('button', { name: 'Compare side by side' }).click();
  await page.waitForURL(/\/client\/compare\?ids=/);
  await expect(page.getByRole('heading', { name: 'Compare developers' })).toBeVisible();
  await expect(page.locator('body')).toContainText('Rohit Verma');
  await expectNoAiWord(page);
  await page.screenshot({ path: shot('04-client-compare-m'), fullPage: true });
});

test('client saves a search with an email alert and sees it in saved searches', async ({ page }) => {
  await login(page, 'client');
  await page.goto('/search?q=' + encodeURIComponent('Node.js developer'));
  const save = page.locator('.fd-save');
  await expect(save).toBeVisible();
  await save.getByLabel('Email me new matches').check();
  await save.getByRole('button', { name: 'Save this search' }).click();
  await expect(save.getByRole('button', { name: 'Saved with alert' })).toBeVisible();
  await page.goto('/client/searches');
  const row = page.locator('tr', { hasText: 'Node.js developer' }).first();
  await expect(row).toBeVisible();
  await expect(row.getByLabel('Email alert')).toBeChecked();
  await expectNoAiWord(page);
  await page.screenshot({ path: shot('05-client-saved-searches-m'), fullPage: true });
});
