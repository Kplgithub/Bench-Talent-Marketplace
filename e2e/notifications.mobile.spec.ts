import { test, expect } from '@playwright/test';

/** Phone check of the bell (header and account area). Needs `npm run seed:test-accounts`. */
const SHOTS = process.env.SHOTS_DIR || 'e2e/.results/notifications';

test('bell on a phone: header, account area and panel fit the screen', async ({ page, browser }) => {
  await page.goto('/login');
  await page.fill('input[name=email]', 'sanjay@codevista.example.com');
  await page.fill('input[name=password]', 'Codevista@2026');
  await page.press('input[name=password]', 'Enter');
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));

  // The client writes, so the company has something unread.
  const cctx = await browser.newContext();
  const cp = await cctx.newPage();
  await cp.goto('/login');
  await cp.fill('input[name=email]', 'aditi@brightcart.example.com');
  await cp.fill('input[name=password]', 'Brightcart@2026');
  await cp.press('input[name=password]', 'Enter');
  await cp.waitForURL((u) => !u.pathname.startsWith('/login'));
  const threads = (await (await cp.request.get('/api/chat/threads')).json()).threads;
  for (const t of threads.slice(0, 2)) await cp.request.post(`/api/chat/threads/${t.id}/messages`, { data: { body: 'Can we fix a call for tomorrow at 11?' } });
  await cctx.close();

  await page.goto('/');
  const bell = page.getByRole('button', { name: /^Notifications/ });
  await expect(bell).toBeVisible();
  await expect(page.locator('.notif-count')).toBeVisible({ timeout: 10_000 });
  await page.screenshot({ path: `${SHOTS}/header-bell-mobile.png` });
  await bell.click();
  const panel = page.locator('.notif-panel');
  await expect(panel).toBeVisible();
  const box = (await panel.boundingBox())!;
  const vw = page.viewportSize()!.width;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vw);
  await page.screenshot({ path: `${SHOTS}/header-panel-mobile.png` });
  await page.keyboard.press('Escape');

  await page.goto('/company');
  await expect(page.getByRole('button', { name: /^Notifications/ })).toBeVisible();
  const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollW).toBeLessThanOrEqual(vw + 1);
  await page.getByRole('button', { name: /^Notifications/ }).click();
  await expect(page.locator('.notif-panel')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/company-area-panel-mobile.png` });
});
