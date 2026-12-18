import { test, expect, type Browser, type Page } from '@playwright/test';
import { expectNoAiWord } from './helpers';

/** Needs `npm run seed:test-accounts`: Aditi (client) and Sanjay (company) already have a chat. */
const COMPANY = { email: 'sanjay@codevista.example.com', password: 'Codevista@2026' };
const CLIENT = { email: 'aditi@brightcart.example.com', password: 'Brightcart@2026' };

async function signIn(browser: Browser, who: typeof COMPANY, opts: Parameters<Browser['newContext']>[0] = {}) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  await page.goto('/login');
  await page.fill('input[name=email]', who.email);
  await page.fill('input[name=password]', who.password);
  await page.press('input[name=password]', 'Enter');
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  return { ctx, page };
}

const bell = (page: Page) => page.getByRole('button', { name: /^Notifications/ });

test('visitors have no bell', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.site-header')).toBeVisible();
  await expect(bell(page)).toHaveCount(0);
});

test('a chat message lights the other side\'s bell live; opening it goes to the chat and clears it', async ({ browser }) => {
  const co = await signIn(browser, COMPANY);
  const cl = await signIn(browser, CLIENT);
  await co.page.request.post('/api/notifications/read-all');
  await co.page.goto('/company');
  await expect(bell(co.page)).toHaveAttribute('aria-label', 'Notifications');

  const threads = (await (await cl.page.request.get('/api/chat/threads')).json()).threads;
  const thread = threads.find((t: any) => t.company.name !== 'The company') ?? threads[0];
  const text = `Is the developer free next week? Ref ${Math.random().toString(36).replace(/[^a-z]/g, "").slice(0, 6)}`;
  const sent = await cl.page.request.post(`/api/chat/threads/${thread.id}/messages`, { data: { body: text } });
  expect(sent.status()).toBe(201);
  // Blocked contact details never reach the bell.
  const blocked = await cl.page.request.post(`/api/chat/threads/${thread.id}/messages`, { data: { body: 'call me on 9876543210' } });
  expect(blocked.status()).toBe(422);

  await expect(bell(co.page)).toHaveAttribute('aria-label', 'Notifications, 1 unread', { timeout: 10_000 });
  await expect(co.page.locator('.notif-count')).toHaveText('1');
  await bell(co.page).click();
  const item = co.page.locator('.notif-item.unread').first();
  await expect(item).toContainText('New message from');
  await expect(item).toContainText(text);
  await expect(co.page.locator('.notif-panel')).not.toContainText('9876543210');
  await expectNoAiWord(co.page);
  await item.click();
  await co.page.waitForURL(`**/company/inbox/${thread.id}`);
  await expect(bell(co.page)).toHaveAttribute('aria-label', 'Notifications', { timeout: 10_000 });
  await co.ctx.close();
  await cl.ctx.close();
});

test('mark all as read, and the browser alerts switch is offered', async ({ browser }) => {
  const cl = await signIn(browser, CLIENT, { permissions: ['notifications'] });
  const co = await signIn(browser, COMPANY);
  const threads = (await (await co.page.request.get('/api/chat/threads')).json()).threads;
  await co.page.request.post(`/api/chat/threads/${threads[0].id}/messages`, { data: { body: 'Sharing the updated plan today.' } });
  await cl.page.goto('/search');
  await expect(cl.page.locator('.notif-count')).toBeVisible({ timeout: 10_000 });
  await bell(cl.page).click();
  await expect(cl.page.locator('.notif-push')).toContainText(/Get an alert even when this tab is closed|Browser alerts are on|Browser alerts are blocked/);
  await cl.page.getByRole('button', { name: 'Mark all as read' }).click();
  await expect(cl.page.locator('.notif-count')).toHaveCount(0);
  await expect(cl.page.locator('.notif-item.unread')).toHaveCount(0);
  await cl.page.keyboard.press('Escape');
  await expect(cl.page.locator('.notif-panel')).toHaveCount(0);
  await co.ctx.close();
  await cl.ctx.close();
});
