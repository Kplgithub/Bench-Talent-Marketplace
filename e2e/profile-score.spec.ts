import { test, expect } from '@playwright/test';
import { login, expectNoAiWord } from './helpers';

// Phone-sized screen: the company checks a developer's profile score and fixes missing steps.
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

test('profile score shows missing steps that jump to the right field, and the % shows on the phone list', async ({ page }) => {
  const name = `Score Check ${Date.now()}`;
  await login(page, 'company', '/company/developers/new');
  await page.fill('#d-name', name);
  await page.fill('#d-role', 'Frontend Developer');
  await page.fill('#d-email', `score.${Date.now()}@nimbus.example.com`);
  await page.fill('#d-years', '2');
  await page.getByLabel('Skill', { exact: true }).first().fill('React');
  await page.getByLabel('Years', { exact: true }).first().fill('2');
  await page.getByRole('button', { name: /^Save/ }).click();
  await page.waitForURL(/\/company\/developers\/[0-9a-f-]+/);
  const devUrl = page.url();

  const card = page.getByRole('region', { name: 'Profile score' });
  await expect(card).toBeVisible();
  const pct = Number((await card.locator('.score-num').innerText()).replace('%', ''));
  expect(pct).toBeLessThan(100);
  const missing = card.getByRole('list', { name: 'Missing steps' });
  for (const step of ['Education', 'Work experience', 'At least 1 project with description', 'Resume uploaded']) {
    await expect(missing.getByRole('link', { name: step, exact: true })).toBeVisible();
  }
  await page.screenshot({ path: 'e2e/.results/profile-score-card-mobile.png' });

  await missing.getByRole('link', { name: 'Education', exact: true }).click();
  await expect(page).toHaveURL(/#fix-education$/);
  await expect(page.locator('#fix-education')).toBeInViewport();
  await page.screenshot({ path: 'e2e/.results/profile-score-jump-mobile.png' });

  await missing.getByRole('link', { name: 'Rate (monthly or hourly)', exact: true }).click();
  await expect(page.locator('#d-rate-m')).toBeInViewport();

  // Phone list: the score sits under the developer's name.
  await page.goto('/company/developers');
  const row = page.locator('tr', { hasText: name });
  await expect(row.locator('.dev-score-inline')).toBeVisible();
  await expect(row.locator('.dev-score-inline')).toHaveText(`${pct}% complete`);
  await expect(page.locator('th.dev-score-col')).toBeHidden();
  await expectNoAiWord(page);
  await page.screenshot({ path: 'e2e/.results/profile-score-list-mobile.png', fullPage: true });
  expect(devUrl).toContain('/company/developers/');
});

test.describe('wide screen', () => {
  test.use({ viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  test('the score stays in its own Profile column', async ({ page }) => {
    await login(page, 'company', '/company/developers');
    await expect(page.locator('th.dev-score-col')).toBeVisible();
    await expect(page.locator('.dev-score-inline').first()).toBeHidden();
  });
});
