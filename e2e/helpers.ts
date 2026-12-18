import { expect, type Page } from '@playwright/test';

export const USERS = {
  client: { email: 'rahul@client.example.com', password: 'Demo@12345' },
  company: { email: 'priya@nimbus.example.com', password: 'Demo@12345' },
  admin: { email: process.env.SEED_ADMIN_EMAIL || 'admin@example.com', password: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345' },
};

/**
 * The admin panel has its own address. Tests use 127.0.0.1 (start the site with ADMIN_HOST=127.0.0.1),
 * because API calls from the test runner cannot resolve admin.localhost the way browsers do.
 */
export const ADMIN = process.env.ADMIN_BASE_URL || 'http://127.0.0.1:3000';

export async function login(page: Page, who: keyof typeof USERS, next?: string) {
  await page.goto(`${who === 'admin' ? ADMIN : ''}/login${next ? `?next=${encodeURIComponent(next)}` : ''}`);
  await page.fill('input[name=email]', USERS[who].email);
  await page.fill('input[name=password]', USERS[who].password);
  await page.press('input[name=password]', 'Enter');
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}

export async function expectNoAiWord(page: Page) {
  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(/\bAI\b/);
  expect(text).not.toMatch(/AI-powered/i);
  expect(text).not.toMatch(/[\u{1F300}-\u{1FAFF}✨]/u);
}
