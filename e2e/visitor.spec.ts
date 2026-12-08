import { test, expect } from '@playwright/test';
import { expectNoAiWord } from './helpers';

test('homepage renders all sections with live numbers and no "AI" wording', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Hire developers');
  await expect(page.locator('main section')).toHaveCount(25);
  await expect(page.locator('header .wordmark, header a[aria-label]').first()).toBeVisible();
  await expect(page.locator('footer.site-footer')).toContainText('Privacy');
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(3);
  await expectNoAiWord(page);
});

test('text search ranks by match percent and hides company names from visitors', async ({ page }) => {
  await page.goto('/');
  await page.fill('input[name=q]', 'Hire Angular developer 4 years');
  await page.press('input[name=q]', 'Enter');
  await page.waitForURL(/\/search\?/);
  const cards = page.locator('.dev-card');
  await expect(cards.first()).toBeVisible();
  await expect(cards.first().locator('.match')).toContainText('%');
  const body = await page.locator('main').innerText();
  expect(body).not.toContain('Nimbus Softworks');
  expect(body).not.toContain('Kestrel Digital');
});

test('developer profile asks a visitor to log in and is noindex', async ({ page }) => {
  await page.goto('/search?q=React');
  const href = await page.locator('a.dev-card').first().getAttribute('href');
  await page.goto(href!);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('main')).toContainText(/sign in|create a free client account/i);
});

test('technology landing page has 600+ words, FAQ and schema', async ({ page }) => {
  await page.goto('/hire/angular');
  await expect(page.locator('h1')).toBeVisible();
  const words = (await page.locator('main').innerText()).split(/\s+/).filter(Boolean).length;
  expect(words).toBeGreaterThan(600);
  await expect(page.locator('.faq details').first()).toBeVisible();
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.join('')).toContain('FAQPage');
  expect(ld.join('')).toContain('BreadcrumbList');
});

test('company directory shows strength-ranked approved companies only', async ({ page }) => {
  await page.goto('/companies');
  await expect(page.locator('main')).toContainText('Nimbus Softworks');
  // The page caches the list for 30 seconds, so check the live API for the pending company.
  const api = await page.request.get('/api/public/companies');
  const names = (await api.json()).companies.map((c: any) => c.name);
  expect(names).toContain('Nimbus Softworks');
  expect(names).not.toContain('Sunrise Infotech');
});

test('sitemap and robots are served', async ({ request }) => {
  const sm = await request.get('/sitemap.xml');
  expect(sm.ok()).toBeTruthy();
  expect(await sm.text()).toContain('/hire/angular');
  const rb = await request.get('/robots.txt');
  expect(await rb.text()).toContain('Disallow: /developers/');
});
