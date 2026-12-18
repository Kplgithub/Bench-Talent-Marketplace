import { test, expect, type Page } from '@playwright/test';
import { Client } from 'pg';
import { expectNoAiWord } from './helpers';

/**
 * Company team roles: owner invites people as Manager or HR, each person has their own login,
 * and each role only opens its own pages (blocked in the API too, not just hidden).
 * Run after: npm run seed:reset && npm run seed:test-accounts
 */
const OWNER = { email: 'sanjay@codevista.example.com', password: 'Codevista@2026' };
const HR = { email: 'meenal@codevista.example.com', password: 'Codevista@2026' };
const NEW = { name: 'Kavya Rao', email: `kavya.${Date.now()}@codevista.example.com`, password: 'Kavya@2026x' };
const API = process.env.API_URL || 'http://localhost:4000';

async function signIn(page: Page, who: { email: string; password: string }) {
  await page.context().clearCookies();
  await page.goto('/login');
  await page.fill('input[name=email]', who.email);
  await page.fill('input[name=password]', who.password);
  await page.press('input[name=password]', 'Enter');
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}

async function inviteLink(email: string): Promise<string> {
  const db = new Client({ connectionString: process.env.DATABASE_URL || 'postgres://bench:bench@localhost:5432/benchhire' });
  await db.connect();
  try {
    const r = await db.query(`SELECT body_text FROM email_log WHERE to_email=$1 AND template_key='team_invite' ORDER BY created_at DESC LIMIT 1`, [email]);
    const m = String(r.rows[0]?.body_text ?? '').match(/\/reset-password\?token=[a-f0-9]+&welcome=1/);
    if (!m) throw new Error(`No invite email for ${email}`);
    return m[0];
  } finally { await db.end(); }
}

const navLabels = (page: Page) => page.locator('nav[aria-label="Sections"] a').allInnerTexts();

test.describe.configure({ mode: 'serial' });

test('owner invites a team member with a role, changes it and resends the invite', async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto('/company/team');
  await expect(page.locator('h1')).toHaveText('Team members');
  await expect(page.locator('body')).toContainText('What each role can do');
  await expect(page.locator(`tr[data-member="${HR.email}"] select`)).toHaveValue('hr');

  await page.fill('#tm-name', NEW.name);
  await page.fill('#tm-email', NEW.email);
  await page.selectOption('#tm-role', 'hr');
  await page.getByRole('button', { name: 'Send invite', exact: true }).click();
  await expect(page.locator('.form-success')).toContainText(`Invite sent to ${NEW.email}`);
  const row = page.locator(`tr[data-member="${NEW.email}"]`);
  await expect(row).toContainText('Invite pending');
  await expect(row.locator('select')).toHaveValue('hr');

  await row.locator('select').selectOption('manager');
  await expect(page.locator('.form-success')).toContainText(`${NEW.name} is now Manager`);
  await page.reload();
  await expect(page.locator(`tr[data-member="${NEW.email}"] select`)).toHaveValue('manager');

  await page.locator(`tr[data-member="${NEW.email}"]`).getByRole('button', { name: 'Resend invite' }).click();
  await expect(page.locator('.form-success')).toContainText(`Invite sent again to ${NEW.email}`);
  await expectNoAiWord(page);
});

test('invited manager sets a password, logs in separately and sees everything but Team', async ({ page }) => {
  await page.context().clearCookies();
  await page.goto(await inviteLink(NEW.email));
  await page.fill('input[name=password]', NEW.password);
  await page.getByRole('button', { name: 'Update password' }).click();
  await page.waitForURL('**/login**');

  await signIn(page, NEW);
  await page.goto('/company');
  const nav = await navLabels(page);
  for (const l of ['Developers', 'Shortlisted', 'Inbox', 'Analytics', 'Billing', 'Reviews', 'Company profile']) expect(nav.join('|')).toContain(l);
  expect(nav.join('|')).not.toContain('Team');
  await expect(page.locator('body')).toContainText('Manager');

  await page.goto('/company/team');
  await expect(page.locator('.role-block')).toContainText('Your team role is Manager');
  expect((await page.request.get(`${API}/api/company/team`)).status()).toBe(403);
  await page.goto('/company/analytics');
  await expect(page.locator('.role-block')).toHaveCount(0);
});

test('HR only opens developers, shortlists, chats, requirements and billing; can still pay', async ({ page }) => {
  await signIn(page, HR);
  await page.goto('/company');
  const nav = (await navLabels(page)).join('|');
  for (const l of ['Developers', 'Shortlisted', 'Inbox', 'Requirements', 'Billing', 'Settings']) expect(nav).toContain(l);
  for (const l of ['Analytics', 'Reviews', 'Company profile', 'Team']) expect(nav).not.toContain(l);
  await expect(page.locator('body')).not.toContainText('Edit profile');

  for (const p of ['/company/analytics', '/company/reviews', '/company/profile', '/company/team']) {
    await page.goto(p);
    await expect(page.locator('.role-block')).toContainText('Your team role is HR');
  }
  // Blocked in the API too.
  expect((await page.request.put(`${API}/api/company/me`, { data: { about: 'x' } })).status()).toBe(403);
  expect((await page.request.get(`${API}/api/company/analytics`)).status()).toBe(403);
  expect((await page.request.get(`${API}/api/company/reviews`)).status()).toBe(403);
  expect((await page.request.post(`${API}/api/company/team`, { data: { name: 'X Y', email: 'x@codevista.example.com', role: 'hr' } })).status()).toBe(403);

  // Pages HR does have.
  for (const p of ['/company/developers', '/company/requests', '/company/inbox', '/company/requirements', '/company/billing']) {
    await page.goto(p);
    await expect(page.locator('.role-block')).toHaveCount(0);
  }
  // Payment is open to every role: HR can start a slot order.
  const order = await page.request.post(`${API}/api/company/billing/orders`, { data: { slots: 1 } });
  expect(order.status()).toBeLessThan(300);
  await expectNoAiWord(page);
});

test('owner removes the invited member and their login stops working', async ({ page }) => {
  await signIn(page, OWNER);
  await page.goto('/company/team');
  page.once('dialog', (d) => d.accept());
  await page.locator(`tr[data-member="${NEW.email}"]`).getByRole('button', { name: 'Remove' }).click();
  await expect(page.locator(`tr[data-member="${NEW.email}"]`)).toHaveCount(0);

  await page.context().clearCookies();
  await page.goto('/login');
  await page.fill('input[name=email]', NEW.email);
  await page.fill('input[name=password]', NEW.password);
  await page.press('input[name=password]', 'Enter');
  await expect(page.locator('.form-error')).toBeVisible();
});
