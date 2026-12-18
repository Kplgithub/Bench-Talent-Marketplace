import { expect, test } from '@playwright/test';
import { expectNoAiWord, login, ADMIN } from './helpers';

test.describe.serial('companies pages and review sites', () => {
  test('directory shows combined reviews, no bench count, and the per-platform panel', async ({ page }) => {
    await page.goto('/companies');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('every review in one place');
    const body = await page.locator('main').innerText();
    expect(body).not.toMatch(/on (the )?bench|developers? available|bench size|most developers/i);
    await expectNoAiWord(page);
    const nimbus = page.locator('.dir-card', { hasText: 'Nimbus Softworks' });
    // Seed: 1 site review (5.0) + Clutch 38 + GoodFirms 21 + Google 64 verified; Trustpilot is still pending.
    await expect(nimbus.locator('.review-badge')).toContainText('124 reviews');
    await nimbus.locator('.review-badge').click();
    const panel = nimbus.locator('.review-panel');
    await expect(panel).toBeVisible();
    for (const t of ['Clutch', '38 reviews', 'GoodFirms', '21 reviews', 'Google', '64 reviews']) await expect(panel).toContainText(t);
    await expect(panel).not.toContainText('Trustpilot');
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
  });

  test('company page overview is public, reviews panel opens, no bench count', async ({ page }) => {
    await page.goto('/companies/nimbus-softworks');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nimbus Softworks');
    await expect(page.getByRole('heading', { name: 'Services' })).toBeVisible();
    await expect(page.locator('main')).toContainText('Web app development');
    await expect(page.locator('main')).toContainText('Sign in to read client reviews');
    expect(await page.locator('main').innerText()).not.toMatch(/on (the )?bench|developers? available/i);
    await page.locator('.co-hero .review-badge').click();
    await expect(page.locator('.review-panel')).toContainText('Total');
    await expect(page.locator('.review-panel a', { hasText: 'View' }).first()).toHaveAttribute('href', /clutch\.co/);
    await expectNoAiWord(page);
  });

  test('company adds a review site, admin verifies it, total goes up', async ({ page, browser }) => {
    await login(page, 'company', '/company/reviews');
    await page.goto('/company/reviews');
    await expect(page.getByRole('heading', { name: 'Reviews on other sites' })).toBeVisible();
    // A link to the wrong site is refused.
    await page.getByRole('button', { name: 'Add another site' }).click();
    const g2 = page.locator('.rs-row', { hasText: 'G2' });
    await g2.getByLabel('Profile link').fill('https://clutch.co/profile/nimbus');
    await g2.getByLabel('Reviews').fill('10');
    await g2.getByLabel('Rating').fill('4.0');
    await g2.getByRole('button', { name: 'Add' }).click();
    await expect(g2.locator('.form-error')).toContainText('G2 profile page');
    await g2.getByLabel('Profile link').fill('https://www.g2.com/sellers/nimbus-softworks');
    await g2.getByRole('button', { name: 'Add' }).click();
    await expect(page.locator('.rs-row', { hasText: 'G2' })).toContainText('Waiting for check');

    // Pending numbers do not count yet.
    const before = await (await page.request.get('/api/public/companies/nimbus-softworks')).json();
    expect(before.reviewBreakdown.total).toBe(124);

    const ctx = await browser.newContext();
    const admin = await ctx.newPage();
    await login(admin, 'admin', '/admin/review-sites');
    await admin.goto(ADMIN + '/admin/review-sites');
    const card = admin.locator('article', { hasText: 'G2' }).filter({ hasText: 'Nimbus Softworks' });
    await card.getByRole('button', { name: 'Verify' }).click();
    await expect(admin.locator('article', { hasText: 'G2' }).filter({ hasText: 'Nimbus Softworks' })).toHaveCount(0);
    await ctx.close();

    const after = await (await page.request.get('/api/public/companies/nimbus-softworks')).json();
    expect(after.reviewBreakdown.total).toBe(134);
    expect(after.reviewBreakdown.sources.map((s: any) => s.platform)).toContain('g2');

    // Clean up so the test can run again on the same data.
    expect((await page.request.delete('/api/company/review-sources/g2')).ok()).toBeTruthy();
  });

  test('admin can reject with a reason the company sees', async ({ page, browser }) => {
    await login(page, 'admin', '/admin/review-sites');
    await page.goto(ADMIN + '/admin/review-sites');
    const card = page.locator('article', { hasText: 'Trustpilot' });
    await card.getByRole('button', { name: 'Reject' }).click();
    await card.getByLabel('Reason').fill('Count on the page is 9, not 12.');
    await card.getByRole('button', { name: 'Reject' }).click();
    await expect(page.locator('article', { hasText: 'Trustpilot' })).toHaveCount(0);

    const ctx = await browser.newContext();
    const co = await ctx.newPage();
    await login(co, 'company', '/company/reviews');
    await co.goto('/company/reviews');
    const row = co.locator('.rs-row', { hasText: 'Trustpilot' });
    await expect(row).toContainText('Not accepted');
    await expect(row).toContainText('Count on the page is 9, not 12.');
    // Resubmitting puts it back in the queue.
    await row.getByRole('button', { name: 'Update' }).click();
    await row.getByLabel('Reviews').fill('9');
    await row.getByRole('button', { name: 'Save and send for check' }).click();
    await expect(co.locator('.rs-row', { hasText: 'Trustpilot' })).toContainText('Waiting for check');
    await ctx.close();
  });

  test('company profile saves services and industries', async ({ page }) => {
    await login(page, 'company', '/company/profile');
    await page.goto('/company/profile');
    const r = await page.request.put('/api/company/me', { data: { services: ['Web app development', 'DevOps'], industries: ['Healthcare'] } });
    expect(r.ok()).toBeTruthy();
    await page.goto('/companies/nimbus-softworks');
    await expect(page.locator('main')).toContainText('DevOps');
  });
});
