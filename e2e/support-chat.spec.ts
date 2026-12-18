import { test, expect } from '@playwright/test';
import { ADMIN, expectNoAiWord, login } from './helpers';

const launcher = (page: import('@playwright/test').Page) => page.getByRole('button', { name: /support chat|chat with support/i }).first();

test('support chat: visitor writes, admin replies from the inbox, visitor sees the reply', async ({ page, browser }) => {
  const name = `Visitor ${Date.now()}`;
  await page.goto('/how-it-works');
  await launcher(page).click();
  const panel = page.getByRole('dialog', { name: 'Support chat' });
  await expect(panel).toBeVisible();
  await expect(panel.getByText('Chat with us')).toBeVisible();
  await expectNoAiWord(page);

  // A free email is refused, a work email works.
  await panel.getByPlaceholder('Your name').fill(name);
  await panel.getByPlaceholder('Work email').fill('someone@gmail.com');
  await panel.getByPlaceholder('Write your message').fill('Can I list 5 developers?');
  await panel.getByRole('button', { name: 'Send message' }).click();
  await expect(panel.getByRole('alert')).toBeVisible();
  await panel.getByPlaceholder('Work email').fill('neha@quickbuild.example.com');
  await panel.getByRole('button', { name: 'Send message' }).click();
  await expect(panel.locator('.sc-user .sc-bubble')).toHaveText('Can I list 5 developers?');
  await expect(panel.getByText('We have your message')).toBeVisible();
  // After the first message the details fields are gone.
  await expect(panel.getByPlaceholder('Your name')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);

  // Admin replies from the inbox.
  const adminCtx = await browser.newContext();
  const admin = await adminCtx.newPage();
  await login(admin, 'admin');
  await admin.goto(`${ADMIN}/admin/support`);
  await expect(admin.getByRole('heading', { name: 'Support chat' })).toBeVisible();
  await admin.locator('.sup-item', { hasText: name }).click();
  await expect(admin.locator('.sup-bubble', { hasText: 'Can I list 5 developers?' })).toBeVisible();
  await expect(admin.getByText('started on /how-it-works')).toBeVisible();
  await admin.getByPlaceholder(`Reply to ${name}`).fill('Yes. Sign up as a company and add them.');
  await admin.getByRole('button', { name: 'Send reply' }).click();
  await expect(admin.locator('.sup-msg.me .sup-bubble', { hasText: 'Sign up as a company' })).toBeVisible();
  await admin.getByRole('button', { name: 'Close chat' }).click();
  await expect(admin.getByRole('button', { name: 'Reopen' })).toBeVisible();
  await adminCtx.close();

  // The visitor sees the reply on the next page load, with an unread badge on the button.
  await page.goto('/');
  await expect(page.locator('.sc-badge')).toHaveText('1', { timeout: 10_000 });
  await launcher(page).click();
  await expect(panel.locator('.sc-admin .sc-bubble', { hasText: 'Sign up as a company' })).toBeVisible();
  await expect(panel.getByText('This chat was closed')).toBeVisible();
});

test('support chat: a signed-in client writes without giving name or email; shows in the client area too', async ({ page }) => {
  await login(page, 'client');
  await page.goto('/client');
  await launcher(page).click();
  const panel = page.getByRole('dialog', { name: 'Support chat' });
  await expect(panel.getByText(/^Hi Rahul!/)).toBeVisible();
  await expect(panel.getByPlaceholder('Your name')).toHaveCount(0);
  await panel.getByPlaceholder('Write your message').fill('Where is my invoice?');
  await page.keyboard.press('Enter');
  await expect(panel.locator('.sc-user .sc-bubble', { hasText: 'Where is my invoice?' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
});
