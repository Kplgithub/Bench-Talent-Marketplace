import { test, expect, type BrowserContext } from '@playwright/test';
import jwt from 'jsonwebtoken';
import { expectNoAiWord } from './helpers';

/**
 * Google / LinkedIn sign-up screens. The real Google step cannot run in a test, so the test places the
 * signed "verified account waiting" cookie the API sets after Google answers, then finishes the form.
 * Start the API with the same JWT_SECRET (default dev secret when unset).
 */
const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';

async function socialCookie(context: BrowserContext, baseURL: string, email: string, name: string) {
  const value = jwt.sign({ kind: 'social', provider: 'google', providerId: `g-${email}`, email, name }, SECRET, { expiresIn: '30m' });
  await context.addCookies([{ name: 'bh_social', value, url: `${baseURL}/api/auth`, httpOnly: true, sameSite: 'Lax' }]);
}

test.describe('Google and LinkedIn sign-up', () => {
  test('buttons stay hidden on login and both sign-up forms when no keys are set', async ({ page }) => {
    for (const path of ['/login', '/signup/client', '/signup/company']) {
      await page.goto(path);
      await expect(page.locator('form h1')).toBeVisible();
      await expect(page.getByText('Continue with Google')).toHaveCount(0);
      await expect(page.getByText('Continue with LinkedIn')).toHaveCount(0);
    }
  });

  test('a personal Gmail account gets a clear message', async ({ page }) => {
    await page.goto('/signup/company?error=oauth_personal_email');
    await expect(page.locator('.form-error')).toContainText('personal email');
  });

  test('new company finishes sign-up after Google with no password', async ({ page, context, baseURL }) => {
    const email = `owner${Date.now()}@lumenworks.com`;
    await socialCookie(context, baseURL!, email, 'Neha Rao');
    // From the login page a new person lands on the chooser, which explains what happened.
    await page.goto('/signup');
    await expect(page.locator('.social-pending')).toContainText(email);
    await page.goto('/signup/company');
    await expect(page.locator('.social-pending')).toContainText('Signed in with Google');
    await expect(page.locator('input[name=password]')).toHaveCount(0);
    await expect(page.locator('#contactPerson')).toHaveValue('Neha Rao');
    await expectNoAiWord(page);
    await page.fill('#companyName', 'Lumenworks');
    await page.getByRole('button', { name: 'Create company account' }).click();
    await page.waitForURL((u) => u.pathname.startsWith('/company'));
    const me = await (await page.request.get('/api/auth/me')).json();
    expect(me.user).toMatchObject({ email, role: 'company' });
  });

  test('new client can switch back to email and password', async ({ page, context, baseURL }) => {
    await socialCookie(context, baseURL!, `buyer${Date.now()}@brightlane.com`, 'Arun Shah');
    await page.goto('/signup/client');
    await expect(page.locator('#name')).toHaveValue('Arun Shah');
    await page.getByRole('button', { name: 'Use a different email' }).click();
    await expect(page.locator('.social-pending')).toHaveCount(0);
    await expect(page.locator('input[name=password]')).toBeVisible();
    await expect(page.locator('#email')).toBeVisible();
  });
});
