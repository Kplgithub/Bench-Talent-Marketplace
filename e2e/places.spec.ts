import { test, expect, type Page } from '@playwright/test';
import { expectNoAiWord } from './helpers';

/** City, state and skill-in-city pages. Seed data: Nimbus Softworks in Pune, Orbit in Hyderabad, Kestrel in Ahmedabad, Codevista in Indore. */

const robots = (page: Page) => page.evaluate(() => document.querySelector('meta[name="robots"]')?.getAttribute('content') ?? '');
const ldTypes = async (page: Page) => (await page.locator('script[type="application/ld+json"]').allTextContents()).map((s) => JSON.parse(s)['@type']);

test('city page shows live counts, developers, skills and companies', async ({ page }) => {
  await page.goto('/hire-developers-in/pune');
  await expect(page.locator('h1')).toHaveText('Hire developers in Pune');
  await expect(page).toHaveTitle(/Hire Developers in Pune/);
  expect(await robots(page)).not.toContain('noindex');
  await expect(page.locator('.breadcrumbs')).toContainText('Maharashtra');
  const devs = Number(await page.locator('.pl-stat').first().locator('dd').innerText());
  expect(devs).toBeGreaterThan(0);
  await expect(page.locator('#profiles .h-dev')).toHaveCount(Math.min(devs, 6));
  await expect(page.locator('.pl-co')).toContainText(['Nimbus Softworks']);
  // Skill chips go to the skill-in-city pages.
  await expect(page.locator('.pl-skills a[href="/hire/react/pune"]')).toBeVisible();
  // Visitors never see who employs a developer.
  await expect(page.locator('#profiles')).not.toContainText('Nimbus');
  const types = await ldTypes(page);
  for (const t of ['BreadcrumbList', 'FAQPage', 'Service']) expect(types).toContain(t);
  await expectNoAiWord(page);
});

test('state page lists its cities and links to them', async ({ page }) => {
  await page.goto('/hire-developers-in/maharashtra');
  await expect(page.locator('h1')).toHaveText('Hire developers in Maharashtra');
  await expect(page.locator('a.pl-city[href="/hire-developers-in/pune"]')).toBeVisible();
  // Cities without companies are shown but not linked.
  await expect(page.locator('a.pl-city[href="/hire-developers-in/nagpur"]')).toHaveCount(0);
  await expectNoAiWord(page);
});

test('a city with no companies opens but stays out of search and the sitemap', async ({ page, request }) => {
  await page.goto('/hire-developers-in/bengaluru');
  await expect(page.locator('h1')).toHaveText('Hire developers in Bengaluru');
  expect(await robots(page)).toContain('noindex');
  await expect(page.locator('.pl-empty')).toBeVisible();
  const xml = await (await request.get('/sitemap.xml')).text();
  expect(xml).not.toContain('/hire-developers-in/bengaluru');
  expect(xml).toContain('/hire-developers-in/pune');
  expect(xml).toContain('/hire-developers-in/maharashtra');
  expect(xml).toContain('/hire/react/pune');
  expect(xml).toContain('/locations');
});

test('skill in city page shows only that city and links to other cities', async ({ page }) => {
  await page.goto('/hire/react/pune');
  await expect(page.locator('h1')).toHaveText('Hire React developers in Pune');
  expect(await robots(page)).not.toContain('noindex');
  const n = await page.locator('#profiles .h-dev').count();
  expect(n).toBeGreaterThan(0);
  for (const card of await page.locator('#profiles .h-dev').all()) await expect(card).toContainText('React');
  await expect(page.locator('a[href^="/hire/react/"]').filter({ hasText: 'React in' }).first()).toBeVisible();
  await expect(page.locator('.breadcrumbs a[href="/hire/react"]')).toBeVisible();
  await expectNoAiWord(page);

  // No React developer in Bengaluru: page opens with noindex and points elsewhere.
  await page.goto('/hire/react/bengaluru');
  expect(await robots(page)).toContain('noindex');
  await expect(page.locator('.pl-empty')).toBeVisible();
});

test('every skill has a page; skills without developers or copy are noindex', async ({ page }) => {
  await page.goto('/hire/css');
  await expect(page.locator('h1')).toContainText('CSS');
  expect(await robots(page)).not.toContain('noindex');
  await page.goto('/hire/kotlin');
  await expect(page.locator('h1')).toContainText('Kotlin');
  expect(await robots(page)).toContain('noindex');
  // The React page links to its city pages.
  await page.goto('/hire/react');
  await expect(page.locator('a[href="/hire/react/pune"]')).toBeVisible();
});

test('locations page and footer link to city pages', async ({ page }) => {
  await page.goto('/locations');
  await expect(page.locator('h1')).toContainText('city and state');
  await expect(page.locator('a[href="/hire-developers-in/pune"]').first()).toBeVisible();
  await expect(page.locator('footer a[href="/locations"]')).toHaveCount(1);
  await expect(page.locator('footer a[href^="/hire-developers-in/"]').first()).toBeAttached();
  await expectNoAiWord(page);
});

test('skill in state page: opens, links its cities, noindex while the state has one city with the skill', async ({ page }) => {
  await page.goto('/hire/react/maharashtra');
  await expect(page.locator('h1')).toHaveText('Hire React developers in Maharashtra');
  await expect(page.locator('a[href="/hire/react/pune"]').first()).toBeVisible();
  // Seed data has React only in Pune within Maharashtra, so this page would repeat the Pune page.
  expect(await robots(page)).toContain('noindex');
  const types = await ldTypes(page);
  for (const t of ['BreadcrumbList', 'FAQPage', 'Service']) expect(types).toContain(t);
  await expectNoAiWord(page);
  // The Pune page links up to the state page.
  await page.goto('/hire/react/pune');
  await expect(page.locator('a[href="/hire/react/maharashtra"]').first()).toBeAttached();
});

test('level in city page shows only that level and is linked from the city and level pages', async ({ page, request }) => {
  await page.goto('/hire/level/senior/pune');
  await expect(page.locator('h1')).toHaveText('Hire senior developers in Pune');
  expect(await robots(page)).not.toContain('noindex');
  const cards = page.locator('#profiles .h-dev');
  expect(await cards.count()).toBeGreaterThan(0);
  for (const c of await cards.all()) await expect(c.locator('.h-dev-role')).toContainText('Senior');
  await expectNoAiWord(page);
  await page.goto('/hire/level/junior/bengaluru');
  expect(await robots(page)).toContain('noindex');
  await page.goto('/hire-developers-in/pune');
  await expect(page.locator('a[href="/hire/level/senior/pune"]')).toBeVisible();
  await page.goto('/hire/level/senior');
  await expect(page.locator('a[href="/hire/level/senior/pune"]')).toBeVisible();
  const xml = await (await request.get('/sitemap.xml')).text();
  expect(xml).toContain('/hire/level/senior/pune');
  expect(xml).not.toContain('/hire/react/maharashtra');
});
