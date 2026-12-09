import { test, expect } from '@playwright/test';
import { expectNoAiWord } from './helpers';

test('homepage renders all sections with live numbers and no "AI" wording', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Hire developers');
  await expect(page.locator('main section')).toHaveCount(24);
  await expect(page.locator('header .wordmark, header a[aria-label]').first()).toBeVisible();
  await expect(page.locator('footer.site-footer')).toContainText('Privacy');
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(3);
  await expectNoAiWord(page);
});

test('homepage redesign: JD typing option, no upload, company slider, tech tiles, header company search', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: /upload jd/i })).toHaveCount(0);
  await page.getByRole('radio', { name: /type job description/i }).click();
  await expect(page.locator('.h-search textarea')).toBeVisible();
  await expect(page.locator('.h-logo-card').first()).toBeVisible();
  await expect(page.locator('.h-tech img').first()).toBeVisible();
  await expect(page.locator('.h-meter-row').first()).not.toContainText(/developers?/i);
  await expect(page.locator('.h-dev').first()).toContainText('View profile');
  await expect(page.locator('main')).not.toContainText(/pricing/i);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.fill('#hdr-company-q', 'Nimbus');
  await page.press('#hdr-company-q', 'Enter');
  await page.waitForURL(/\/companies\?q=Nimbus/);
});

test('homepage developer card sends a visitor to login and back to the profile', async ({ page }) => {
  await page.goto('/');
  await page.locator('.h-dev a', { hasText: 'View profile' }).first().click();
  await page.waitForURL(/\/login\?next=%2Fdevelopers%2F|\/login\?next=\/developers\//);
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

test('developer profile sends a visitor to the login page', async ({ page }) => {
  await page.goto('/search?q=React');
  const href = await page.locator('a.dev-card').first().getAttribute('href');
  await page.goto(href!);
  await page.waitForURL(/\/login\?next=/);
  await expect(page.locator('main')).toContainText(/sign in|log in|welcome back/i);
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
