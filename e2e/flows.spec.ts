import { test, expect } from '@playwright/test';
import { login, ADMIN } from './helpers';

const MSG = `Hello, can we talk tomorrow? My number is 98765 43210 and email me at rahul@client.example.com ${Date.now()}`;

test.describe.serial('client, company and admin flows', () => {
  let developerUrl = '';

  test('client logs in, sees full profile, shortlists and starts a chat with masked contact details', async ({ page }) => {
    await login(page, 'client', '/search?q=Angular');
    await page.waitForURL(/\/search/);
    const link = page.locator('a.dev-card').first();
    developerUrl = (await link.getAttribute('href'))!;
    await page.goto(developerUrl);
    // Seeded data: Rahul is already approved for some developers, so the company is either hidden or shown.
    await expect(page.locator('main')).toContainText(/after the company approves|company approved your request/i);
    const shortlist = page.getByRole('button', { name: /^shortlist/i });
    const wasShortlisted = /shortlisted/i.test(await shortlist.innerText());
    await shortlist.click();
    await expect(page.getByRole('button', { name: wasShortlisted ? /^shortlist and request/i : /^shortlisted/i })).toBeVisible();
    await page.getByRole('button', { name: /chat with the company|open chat/i }).click();
    await page.waitForURL(/\/client\/chats\//);
    await page.fill('.chat-foot textarea', MSG);
    await page.click('.chat-foot button[type=submit]');
    const last = page.locator('.bubble').last();
    await expect(last).toContainText('Hello, can we talk tomorrow');
    await expect(last).not.toContainText('98765 43210');
    await expect(last).not.toContainText('rahul@client.example.com');
  });

  test('company approves the shortlist request and the client then sees the company', async ({ page, browser }) => {
    await page.goto('/login');
    await page.fill('input[name=email]', 'ravi@orbit.example.com');
    await page.fill('input[name=password]', 'Demo@12345');
    await page.press('input[name=password]', 'Enter');
    await page.waitForURL((u) => !u.pathname.startsWith('/login'));
    await page.goto('/company/requests');
    const list = await (await page.request.get('/api/company/requests')).json();
    const pending = list.requests.find((r: any) => r.status === 'pending' && r.clientName.startsWith('Rahul'));
    expect(pending).toBeTruthy();
    await page.locator('tr', { hasText: pending.developerName }).getByRole('button', { name: /approve/i }).click();
    await expect(page.locator('tr', { hasText: pending.developerName }).locator('.badge')).toContainText(/approved/i);
    const ctx = await browser.newContext({ baseURL: process.env.PW_BASE_URL || 'http://localhost:3000' });
    const cp = await ctx.newPage();
    await login(cp, 'client', '/client');
    const d = await (await cp.request.get(`/api/client/developers/${pending.developerId}`)).json();
    expect(d.detailStatus).toBe('approved');
    expect(d.developer.company.name).toBe('Orbit Tech Labs');
    await ctx.close();
  });

  test('client schedules an interview from the chat', async ({ page }) => {
    await login(page, 'client', '/client/chats');
    await page.locator('.thread-list a').first().click();
    await page.getByRole('button', { name: /schedule interview/i }).click();
    const when = new Date(Date.now() + 2 * 86400_000);
    await page.fill('#iv-date', `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, '0')}-${String(when.getDate()).padStart(2, '0')}`);
    await page.fill('#iv-time', '11:00');
    await page.fill('#iv-link', 'https://meet.example.com/abc');
    await page.locator('.modal').getByRole('button', { name: 'Send invite' }).click();
    await expect(page.locator('.interview-card').last()).toContainText(/interview/i);
  });

  test('company sees the message in its inbox and replies', async ({ page }) => {
    await login(page, 'company', '/company/inbox');
    await page.locator('.thread-list a').first().click();
    await expect(page.locator('.bubble').first()).toBeVisible();
    await page.fill('.chat-foot textarea', 'Sure, tomorrow 11 works for us.');
    await page.click('.chat-foot button[type=submit]');
    await expect(page.locator('.bubble').last()).toContainText('tomorrow 11 works');
  });

  test('company buys a slot in test mode, adds a developer, lists and marks hired', async ({ page }) => {
    await login(page, 'company', '/company/billing');
    const before = Number((await page.locator('.stat-row .stat').nth(1).locator('.value').innerText()).trim());
    await page.getByRole('button', { name: /^Pay/ }).click();
    await expect(page.locator('.form-success')).toContainText('Payment received');
    await expect.poll(async () => Number((await page.locator('.stat-row .stat').nth(1).locator('.value').innerText()).trim())).toBe(before + 1);
    await expect(page.locator('.app-main')).toContainText('INV-');

    await page.goto('/company/developers/new');
    await page.fill('#d-name', 'Test Developer E2E');
    await page.fill('#d-role', 'Frontend Developer');
    await page.fill('#d-email', 'test.dev@nimbus.example.com');
    await page.fill('#d-years', '3');
    await page.getByLabel('Skill', { exact: true }).first().fill('React');
    await page.getByLabel('Years', { exact: true }).first().fill('3');
    await page.getByRole('button', { name: /^Save/ }).click();
    await page.waitForURL(/\/company\/developers\/[0-9a-f-]+/);
    await page.getByRole('button', { name: 'List developer' }).click();
    await expect(page.locator('.badge', { hasText: 'listed' }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Mark as hired' }).click();
    await expect(page.locator('.badge', { hasText: 'hired' }).first()).toBeVisible();
  });

  test('admin approves the pending company and changes the price', async ({ page }) => {
    await login(page, 'admin', '/admin/companies?status=pending');
    await expect(page.locator('main')).toContainText('Sunrise Infotech');
    await page.locator('tr', { hasText: 'Sunrise Infotech' }).getByRole('button', { name: 'Approve' }).click();
    await expect(page.locator('tr', { hasText: 'Sunrise Infotech' })).toHaveCount(0);
    // Put the company back to pending so the visitor directory test stays independent of test order.
    const list = await page.request.get(ADMIN + '/api/admin/companies?q=Sunrise');
    const sunrise = (await list.json()).companies[0];
    expect((await page.request.post(ADMIN + `/api/admin/companies/${sunrise.id}/status`, { data: { status: 'pending' } })).ok()).toBeTruthy();

    await page.goto(ADMIN + '/admin/billing');
    await page.fill('#b-price', '1299');
    await page.getByRole('button', { name: /save pricing/i }).click();
    await expect(page.locator('.form-success')).toBeVisible();
    const r = await page.request.get('/api/public/site');
    expect((await r.json()).pricing.pricePerDeveloperPaise).toBe(129900);
    await page.fill('#b-price', '999');
    await page.getByRole('button', { name: /save pricing/i }).click();
    await expect(page.locator('.form-success')).toBeVisible();
  });

  test('admin can edit website copy and it shows on the site', async ({ page }) => {
    await login(page, 'admin', '/admin/content?section=home');
    const eyebrow = page.locator('input#hero\\.eyebrow');
    await eyebrow.fill('Bench developers, ready this week');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('.form-success')).toBeVisible();
    const r = await page.request.get('/api/public/home');
    expect(JSON.stringify(await r.json())).toContain('ready this week');
  });
});

test('privacy and auth rules are enforced by the API', async ({ request }) => {
  expect((await request.get('/api/company/me')).status()).toBe(401);
  expect((await request.get(ADMIN + '/api/admin/dashboard')).status()).toBe(401);
  const search = await request.get('/api/public/search?q=Angular');
  const dev = (await search.json()).bestFit[0];
  const s = JSON.stringify(dev);
  expect(dev.name).toBeTruthy();
  expect(dev.company).toBeUndefined();
  expect(dev.roleTitle).toBeUndefined();
  expect(s).not.toMatch(/@|Nimbus|Kestrel|Orbit/);
  const profile = await request.get(`/api/client/developers/${dev.id}`);
  expect(profile.status()).toBe(200);
  const pj = await profile.json();
  expect(pj.developer.projects).toBeUndefined();
  expect(pj.developer.company?.name).toBeUndefined();
  expect(JSON.stringify(pj)).not.toMatch(/@|Nimbus|Kestrel|Orbit/);
  const headers = (await request.get('/')).headers();
  expect(headers['x-frame-options'] || headers['content-security-policy']).toBeTruthy();
  expect(headers['x-content-type-options']).toBe('nosniff');
});
