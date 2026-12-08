import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { expectNoAiWord, login } from './helpers';

const DIR = process.env.SHOT_DIR || 'e2e/screenshots';
fs.mkdirSync(DIR, { recursive: true });
const shot = (name: string) => ({ path: `${DIR}/${name}.png`, fullPage: true });

test('mobile: homepage', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expectNoAiWord(page);
  await page.screenshot(shot('01-home-mobile'));
});

test('mobile: search results and developer card', async ({ page }) => {
  await page.goto('/search?q=Hire%20Angular%20developer%204%20years');
  await expect(page.locator('.dev-card').first()).toBeVisible();
  await page.screenshot(shot('02-search-mobile'));
});

test('mobile: technology landing page', async ({ page }) => {
  await page.goto('/hire/angular');
  await page.waitForLoadState('networkidle');
  await page.screenshot(shot('03-landing-angular-mobile'));
});

test('mobile: developer profile as a client and chat', async ({ page }) => {
  await login(page, 'client', '/client/shortlist');
  await page.screenshot(shot('04-client-shortlist-mobile'));
  await page.goto('/client/chats');
  await page.locator('.thread-list a').first().click();
  await page.waitForLoadState('networkidle');
  await page.screenshot(shot('05-client-chat-mobile'));
});

test('mobile: company developers and billing', async ({ page }) => {
  await login(page, 'company', '/company/developers');
  await page.waitForLoadState('networkidle');
  await page.screenshot(shot('06-company-developers-mobile'));
  await page.goto('/company/billing');
  await page.waitForLoadState('networkidle');
  await page.screenshot(shot('07-company-billing-mobile'));
});

test('mobile: admin dashboard and skills', async ({ page }) => {
  await login(page, 'admin', '/admin');
  await page.waitForLoadState('networkidle');
  await page.screenshot(shot('08-admin-dashboard-mobile'));
  await page.goto('/admin/skills');
  await page.screenshot(shot('09-admin-skills-mobile'));
});

test('mobile: pricing and company signup', async ({ page }) => {
  await page.goto('/pricing');
  await page.screenshot(shot('10-pricing-mobile'));
  await page.goto('/signup/company');
  await page.screenshot(shot('11-signup-company-mobile'));
});
