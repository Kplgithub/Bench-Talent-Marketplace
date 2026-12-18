import { test, expect, type Page } from '@playwright/test';
import { expectNoAiWord } from './helpers';

/**
 * The two test logins from `npm run seed:test-accounts` open every page of their portal with real data.
 * Run after: npm run seed:reset && npm run seed:test-accounts
 */
const CLIENT = { email: 'aditi@brightcart.example.com', password: 'Brightcart@2026' };
const COMPANY = { email: 'sanjay@codevista.example.com', password: 'Codevista@2026' };

async function signIn(page: Page, who: { email: string; password: string }) {
  await page.goto('/login');
  await page.fill('input[name=email]', who.email);
  await page.fill('input[name=password]', who.password);
  await page.press('input[name=password]', 'Enter');
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}

async function visit(page: Page, path: string, expected: (string | RegExp)[]) {
  await page.goto(path);
  for (const e of expected) await expect(page.locator('body')).toContainText(e);
  await expectNoAiWord(page);
}

test('test client portal has shortlist, chats, requirement, searches and review', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signIn(page, CLIENT);
  await visit(page, '/client', ['Hello, Aditi']);
  await visit(page, '/client/shortlist', ['Aman Tiwari', 'Ritika Jain', 'Sakshi Agrawal']);
  await visit(page, '/client/chats', ['Aman Tiwari', 'Codevista Technologies', 'Yash Malviya']);
  await visit(page, '/client/requirements', ['Senior React and Next.js developer']);
  await visit(page, '/client/searches', ['Senior React developer Next.js 4 years']);
  await visit(page, '/client/reviews', ['Codevista Technologies']);
  await visit(page, '/client/settings', ['Settings']);
  // The chat with Aman shows the interview card and the messages.
  await page.goto('/client/chats');
  await page.getByText('Aman Tiwari').first().click();
  await expect(page.locator('body')).toContainText('rebuilding our D2C storefront');
  expect(errors).toEqual([]);
});

test('test company portal has developers, requests, inbox, reviews, billing and analytics', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signIn(page, COMPANY);
  await visit(page, '/company', ['Codevista Technologies']);
  await visit(page, '/company/developers', ['Aman Tiwari', 'Nikhil Rathore', 'Priyanka Chouhan']);
  await visit(page, '/company/requests', ['Aditi Rao', 'Ritika Jain']);
  await visit(page, '/company/inbox', ['Aditi Rao']);
  await visit(page, '/company/reviews', ['Yash had our checkout tests running in two weeks']);
  await visit(page, '/company/billing', ['Billing']);
  await visit(page, '/company/analytics', ['Analytics']);
  await visit(page, '/company/profile', ['Company profile']);
  await visit(page, '/company/team', ['Meenal Soni']);
  expect(errors).toEqual([]);
});
