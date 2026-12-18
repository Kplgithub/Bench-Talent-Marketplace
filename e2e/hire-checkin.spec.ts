import { execSync } from 'node:child_process';
import { test, expect, devices } from '@playwright/test';
import { Client } from 'pg';
import { ADMIN, expectNoAiWord, login } from './helpers';

/**
 * 30-day hire check-in, end to end on a phone screen:
 * a client hire turns 30 days old -> the daily job emails the client once and opens a review request ->
 * the client sees "How is ... doing?" on the dashboard -> writes the review -> it stays pending ->
 * the admin approves it -> it shows on the company page.
 * Run after: npm run seed:reset. Set SHOTS_DIR to save phone screenshots.
 */
test.use({ ...devices['Pixel 7'], deviceScaleFactor: 2 });

const DB = process.env.DATABASE_URL || 'postgres://bench:bench@localhost:5432/benchhire';
const DEV = 'Rohit Verma';
const REVIEW = 'Rohit joined our stand-up on day one and has shipped every sprint since.';

async function sql<T = any>(text: string, params: unknown[] = []): Promise<T[]> {
  const c = new Client({ connectionString: DB });
  await c.connect();
  try { return (await c.query(text, params)).rows as T[]; } finally { await c.end(); }
}

async function shot(page: import('@playwright/test').Page, name: string) {
  if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/${name}.png`, fullPage: false });
}

test('client gets a 30-day check-in, writes a review, and it goes live only after admin approval', async ({ page, browser }) => {
  // Rahul hired Rohit Verma (Nimbus) 31 days ago through the platform.
  const [hire] = await sql(
    `UPDATE detail_requests dr SET outcome='hired', outcome_at=now() - interval '31 days', checkin_sent_at=NULL
       FROM developers d, users u
      WHERE d.id=dr.developer_id AND u.id=dr.client_user_id AND d.name=$1 AND u.email='rahul@client.example.com' AND dr.status='approved'
      RETURNING dr.id, dr.company_id, dr.client_user_id`,
    [DEV],
  );
  expect(hire, 'seeded shortlist for Rohit').toBeTruthy();
  await sql(`UPDATE developers SET status='hired', hired_at=now() - interval '31 days' WHERE name=$1`, [DEV]);
  await sql(`DELETE FROM reviews WHERE client_user_id=$1 AND company_id=$2`, [hire.client_user_id, hire.company_id]);
  await sql(`DELETE FROM review_requests WHERE client_user_id=$1 AND company_id=$2`, [hire.client_user_id, hire.company_id]);

  // The daily job (same code the 10:00 schedule runs), twice: the email goes out once.
  execSync('npm run jobs -w @benchhire/api', { stdio: 'ignore' });
  execSync('npm run jobs -w @benchhire/api', { stdio: 'ignore' });
  const mails = await sql(`SELECT subject, body_text FROM email_log WHERE template_key='hire_checkin' AND to_email='rahul@client.example.com'`);
  expect(mails).toHaveLength(1);
  expect(mails[0].subject).toBe(`How is ${DEV} doing?`);
  expect(mails[0].body_text).toContain(`30 days since you hired ${DEV}`);
  expect(mails[0].body_text).toContain('/client/reviews');
  expect(mails[0].body_text).not.toMatch(/\bAI\b/);

  // Client dashboard shows the check-in.
  await login(page, 'client', '/client');
  const note = page.locator('.checkin-note');
  await expect(note).toContainText(`How is ${DEV} doing?`);
  await expectNoAiWord(page);
  await shot(page, '01-client-dashboard-checkin');

  // Write the review from the link.
  await note.getByRole('link', { name: 'Write a review' }).click();
  await expect(page).toHaveURL(/\/client\/reviews/);
  const form = page.locator('form.review-request', { hasText: `How is ${DEV} doing?` });
  await expect(form).toContainText('30 days since you hired');
  await shot(page, '02-client-review-form');
  await form.getByRole('radio', { name: '5 stars' }).click();
  await form.locator('textarea').fill(REVIEW);
  await form.getByRole('button', { name: 'Post review' }).click();
  await expect(page.locator('body')).toContainText('Goes live shortly');
  await expect(page.locator('.checkin-note')).toHaveCount(0);
  await expectNoAiWord(page);
  await shot(page, '03-client-review-pending');

  // Not on the company page until the admin approves it.
  const [co] = await sql(`SELECT slug FROM companies WHERE id=$1`, [hire.company_id]);
  const visitor = await browser.newPage({ ...devices['Pixel 7'] });
  await login(visitor, 'client', `/companies/${co.slug}`);
  await expect(visitor.locator('body')).not.toContainText(REVIEW);

  // The dashboard no longer shows the check-in.
  await page.goto('/client');
  await expect(page.locator('.checkin-note')).toHaveCount(0);

  // Admin approves.
  const adminPage = await browser.newPage({ ...devices['Pixel 7'], deviceScaleFactor: 2 });
  await login(adminPage, 'admin', '/admin/reviews?status=pending');
  const row = adminPage.locator('.card, tr').filter({ hasText: REVIEW.slice(0, 30) }).last();
  await expect(row).toBeVisible();
  await shot(adminPage, '04-admin-review-pending');
  await row.getByRole('button', { name: 'Approve' }).click();
  await expect.poll(async () => (await sql(`SELECT status FROM reviews WHERE client_user_id=$1 AND company_id=$2`, [hire.client_user_id, hire.company_id]))[0]?.status).toBe('approved');
  await adminPage.goto(ADMIN + '/admin/emails');
  await expect(adminPage.locator('body')).toContainText(`How is ${DEV} doing?`);
  await shot(adminPage, '05-admin-email-log');

  // Live on the company page (cached up to a minute).
  await expect.poll(async () => { await visitor.goto(`/companies/${co.slug}`); return visitor.locator('body').innerText(); }, { timeout: 90_000, intervals: [3000] }).toContain(REVIEW.slice(0, 40));
  await visitor.locator(`text=${REVIEW.slice(0, 40)}`).first().scrollIntoViewIfNeeded();
  await shot(visitor, '06-company-page-review-live');
});
