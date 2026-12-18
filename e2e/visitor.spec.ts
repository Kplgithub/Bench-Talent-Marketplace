import { test, expect } from '@playwright/test';
import { expectNoAiWord } from './helpers';

test('homepage renders all sections with live numbers and no "AI" wording', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Hire bench developers');
  // 24 sections; the logo wall is left out while no company has a logo.
  await expect(page.locator('h2.h-wall-title')).toHaveCount((await (await page.request.get('/api/public/home')).json()).wallCompanies.length ? 1 : 0);
  await expect(page.locator('main section')).toHaveCount((await page.locator('h2.h-wall-title').count()) ? 24 : 23);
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
  await expect(page.locator('.h-tech img:visible').first()).toBeVisible();
  await expect(page.locator('.h-meter-row').first()).not.toContainText(/developers?/i);
  await expect(page.locator('.h-dev').first()).toContainText('View profile');
  await expect(page.locator('main')).not.toContainText(/pricing/i);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.fill('#hdr-company-q', 'Nimbus');
  await page.press('#hdr-company-q', 'Enter');
  await page.waitForURL(/\/companies\?q=Nimbus/);
});

test('homepage developer card opens the limited profile for a visitor', async ({ page }) => {
  await page.goto('/');
  await page.locator('.h-dev a', { hasText: 'View profile' }).first().click();
  await page.waitForURL(/\/developers\//);
  await expect(page.getByRole('link', { name: /Shortlist this developer/ })).toHaveAttribute('href', /\/login\?next=\/developers\//);
});

test('text search ranks by match percent and hides company names from visitors', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.fill('input[name=q]', 'Hire Angular developer 4 years');
  await page.press('input[name=q]', 'Enter');
  await page.waitForURL(/\/search\?/);
  const cards = page.locator('.dev-card');
  await expect(cards.first()).toBeVisible();
  await expect(cards.first().locator('.fd-c-match')).toContainText('%');
  // Developer results never show the employing company to visitors (the public top-rated companies section further down may).
  const body = await page.locator('.fd-results').innerText();
  expect(body).not.toContain('Nimbus Softworks');
  expect(body).not.toContain('Kestrel Digital');
});

test('visitor sees a limited developer profile; shortlist sends to login', async ({ page }) => {
  await page.goto('/search?q=React');
  const href = await page.locator('a.dev-card').first().getAttribute('href');
  await page.goto(href!);
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('.chips .chip').first()).toBeVisible();
  // Company, work history, education and projects are grey placeholders, never real text.
  await expect(page.locator('.locked-sec')).toHaveCount(3);
  const text = await page.locator('main').innerText();
  expect(text).not.toMatch(/Nimbus|Kestrel|Orbit/);
  await page.getByRole('link', { name: /Shortlist this developer/ }).click();
  await page.waitForURL(/\/login\?next=%2Fdevelopers%2F|\/login\?next=\/developers\//);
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
  // Profiles stay crawlable so search engines can read their noindex tag; private areas are blocked.
  expect(await rb.text()).toContain('Disallow: /client');
  expect(await rb.text()).not.toContain('Disallow: /developers/');
});

test('hire page: photo hero, deep sections, rate table and post-role form', async ({ page }) => {
  await page.goto('/hire/react');
  await expect(page.locator('.hp-hero h1')).toContainText('React');
  await expect(page.locator('.hp-hero-media img').first()).toHaveAttribute('src', /\/photos\//);
  await expect(page.locator('.hp-change')).toHaveCount(6);
  await expect(page.locator('.hp-table').first()).toBeVisible();
  await expect(page.locator('.hp-check')).toHaveCount(6);
  await expect(page.locator('.hp-step img')).toHaveCount(3);
  await expect(page.locator('.hp-q')).toHaveCount(5);
  await page.locator('.hp-post button').click();
  // Visitors get the one-minute requirement form (no login), with the skill already filled in.
  await page.waitForURL(/\/post-requirement\?skill=React/);
  await expect(page.locator('.prq-form .chip')).toContainText('React');
});

test('hire page without deep content still renders shared sections', async ({ page }) => {
  await page.goto('/hire/docker');
  await expect(page.locator('.hp-hero h1')).toContainText('Docker');
  await expect(page.locator('.hp-tile').first()).toBeVisible();
  await expect(page.locator('.faq details').first()).toBeVisible();
});

test('find developers: skill or typed JD, no upload, filters and tech links', async ({ page }) => {
  await page.goto('/search?q=Java');
  await expect(page.locator('.fd-hero h1')).toBeVisible();
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
  await expect(page.locator('a.fd-card').first()).toBeVisible();
  await page.getByRole('radio', { name: 'Type job description' }).click();
  await expect(page.locator('.fd-jd textarea')).toBeVisible();
  await expect(page.locator('.fd-tech').first()).toHaveAttribute('href', /\/hire\//);
  await page.getByRole('radio', { name: 'Search by skill' }).click();
  await page.getByRole('radio', { name: 'Senior' }).check();
  await expect(page).toHaveURL(/level=senior/);
});

test('find developers: role, level, why-bench, top companies and FAQ sections', async ({ page }) => {
  await page.goto('/search');
  await expect(page.locator('.fd-page .h-role').first()).toBeVisible();
  await expect(page.locator('a.fd-level')).toHaveCount(3);
  await expect(page.locator('.fd-why-media img')).toHaveAttribute('src', /\/photos\//);
  await expect(page.locator('.fd-page .h-company').first()).toBeVisible();
  await expect(page.locator('.fd-page .faq details')).toHaveCount(6);
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.join('')).toContain('FAQPage');
});

test('site opens in the light theme unless the visitor picks another one', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.evaluate(() => localStorage.setItem('theme', 'system'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
