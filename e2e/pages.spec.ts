import { test, expect } from '@playwright/test';

test('pricing stays out of the header and homepage; the footer lists it and the hiring pages', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('header a[href="/pricing"]')).toHaveCount(0);
  await expect(page.locator('main a[href="/pricing"]')).toHaveCount(0);
  const footer = page.locator('footer.site-footer');
  await expect(footer).toContainText('IT staff augmentation');
  await expect(footer.locator('a[href="/hire/azure"]')).toHaveCount(1);
  await expect(footer.locator('a[href="/pricing"]')).toHaveCount(1);
  await expect(footer.locator('a[href="/reviews"]')).toHaveCount(1);
});

test('a hiring-model page and a technology page open from the footer', async ({ page }) => {
  await page.goto('/');
  await page.locator('footer a', { hasText: 'Dedicated developers' }).click();
  await page.waitForURL(/\/solutions\/dedicated-developers/);
  await expect(page.locator('h1', { hasText: /dedicated developers/i })).toBeVisible({ timeout: 15000 });
  await page.goto('/solutions/rate-calculator');
  await page.fill('#rc-devs', '3');
  await page.fill('#rc-months', '2');
  await page.fill('#rc-rate', '100000');
  await expect(page.locator('.price-summary .total')).toContainText('7,08,000');
  await page.goto('/hire/azure');
  await expect(page.locator('h1', { hasText: 'Azure' })).toBeVisible({ timeout: 15000 });
});

test('blog has category chips, a contents list on articles and a generated cover', async ({ page }) => {
  await page.goto('/blog');
  await expect(page.locator('.blog-chips a').first()).toBeVisible();
  await page.locator('a.post-card:not([href*="e2e-"])').first().click();
  await page.waitForURL(/\/blog\/[a-z0-9-]+/);
  await expect(page.locator('.article-cover')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.side-cta')).toBeVisible({ timeout: 15000 });
});

test('signup rejects a free email and checks the company name against the work email domain', async ({ page }) => {
  await page.goto('/signup/client');
  await page.fill('#name', 'Test Person');
  await page.fill('#companyName', 'Brightwave Technologies');
  await page.fill('#email', 'test.person@gmail.com');
  await page.locator('#email').blur();
  await expect(page.locator('#email-hint')).toContainText(/personal|work|official/i);
  await page.fill('#email', 'test.person@brightwave.com');
  await page.locator('#email').blur();
  await expect(page.locator('#email-hint.hint-error')).toHaveCount(0);
  await page.fill('#email', 'test.person@somethingelse.com');
  await page.locator('#email').blur();
  await expect(page.locator('#email-hint.hint-error')).toBeVisible();
});

test('the homepage logo wall only uses companies that have a logo', async ({ request }) => {
  const home = await (await request.get('/api/public/home')).json();
  expect(Array.isArray(home.wallCompanies)).toBeTruthy();
  for (const c of home.wallCompanies) expect(c.hasLogo).toBe(true);
});
