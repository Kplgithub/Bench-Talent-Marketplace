import { test, expect } from '@playwright/test';
import { login, ADMIN, expectNoAiWord } from './helpers';

const MSG = `Hello, can we talk tomorrow? My number is 98765 43210 and email me at rahul@client.example.com ${Date.now()}`;

test.describe.serial('client, company and admin flows', () => {
  let developerUrl = '';

  let poojaId = '';

  test('client shortlists a developer; the chat stays locked until the company opens it', async ({ page }) => {
    await login(page, 'client', '/client');
    const search = await (await page.request.get('/api/public/search?q=Angular')).json();
    const pooja = (search.all ?? [...search.bestFit, ...(search.top5 ?? []), ...(search.rest ?? [])]).find((d: any) => d.name === 'Pooja Iyer');
    expect(pooja).toBeTruthy();
    poojaId = pooja.id;
    developerUrl = `/developers/${poojaId}`;
    await page.goto(developerUrl);
    // Seeded: Rahul has shortlisted Pooja and Orbit has not opened the chat yet.
    await expect(page.getByRole('button', { name: /shortlisted · waiting for the company/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /open chat/i })).toHaveCount(0);
    await expect(page.locator('main')).toContainText(/as soon as it opens the chat/i);
    const locked = await page.request.post('/api/chat/threads', { data: { developerId: poojaId } });
    expect(locked.status()).toBe(403);
    await page.goto('/client/shortlist');
    await expect(page.locator('.sl-state', { hasText: /waiting for the company/i }).first()).toBeVisible();
  });

  test('company sees the shortlist without client details, pays on the hold page and the chat opens; contact details are blocked', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name=email]', 'ravi@orbit.example.com');
    await page.fill('input[name=password]', 'Demo@12345');
    await page.press('input[name=password]', 'Enter');
    await page.waitForURL((u) => !u.pathname.startsWith('/login'));
    await page.goto('/company/requests');
    const row = page.locator('.sl-row', { hasText: 'Pooja Iyer' }).filter({ hasText: /pay to open/i }).first();
    await expect(row).toContainText(/hidden until you open the chat/i);
    await expect(row).not.toContainText('Rahul');
    await row.click();
    await page.waitForURL(/\/company\/requests\/[0-9a-f-]+$/);
    await expect(page.locator('.sl-chat-locked')).toContainText(/locked/i);
    await page.getByRole('link', { name: /unlock chat/i }).click();
    await page.waitForURL(/\/pay$/);
    await expect(page.locator('.pay-hold')).toContainText(/held, not spent/i);
    await expect(page.locator('.pay-hold')).toContainText(/only shortlisted/i);
    await expect(page.locator('.pay-hold')).toContainText(/same account or card you paid from/i);
    await page.getByRole('button', { name: /^pay .* and open chat/i }).click();
    await page.waitForURL(/\/company\/inbox\//);
    await expect(page.locator('.chat-head')).toContainText('Rahul');
    await expect(page.locator('.deal-bar')).toContainText(/on hold/i);
    await page.fill('.chat-foot textarea', MSG);
    await page.click('.chat-foot button[type=submit]');
    await expect(page.locator('.chat-blocked')).toContainText(/not sent/i);
    await expect(page.locator('.bubble', { hasText: '98765' })).toHaveCount(0);
    await page.fill('.chat-foot textarea', 'Hello Rahul, Pooja can start next Monday. Shall we set up an interview?');
    await page.click('.chat-foot button[type=submit]');
    await expect(page.locator('.bubble').last()).toContainText('Pooja can start next Monday');
    await page.goto('/company/billing');
    await expect(page.locator('.app-main')).toContainText(/on hold · client deciding/i);
  });

  test('client books an interview slot from the chat calendar, with a created call link', async ({ page }) => {
    await login(page, 'client', '/client/chats');
    await page.locator('.thread-list a', { hasText: 'Pooja Iyer' }).first().click();
    await page.getByRole('button', { name: /schedule interview/i }).click();
    const modal = page.locator('.iv-modal');
    await expect(modal.getByRole('tab', { name: 'Free slots' })).toHaveAttribute('aria-selected', 'true');
    await expect(modal).toContainText(/Mon to Fri, 11:00 to 18:00/);
    await expect(modal.getByRole('button', { name: 'Book interview' })).toBeDisabled();
    await modal.locator('.iv-days-strip button').nth(1).click();
    await modal.locator('.iv-slots button').first().click();
    // Only video call links: a WhatsApp link is refused before sending.
    await modal.locator('#iv-link').fill('https://wa.me/919876543210');
    await expect(modal.locator('.iv-link-row')).toBeVisible();
    await modal.getByRole('button', { name: 'Book interview' }).click();
    await expect(modal.locator('.form-error')).toContainText(/Google Meet, Zoom/);
    await modal.getByRole('button', { name: 'Create link' }).click();
    await expect(modal.locator('#iv-link')).toHaveValue(/^https:\/\/meet\.jit\.si\/Unbench-/);
    await modal.getByRole('button', { name: 'Book interview' }).click();
    const card = page.locator('.interview-card').last();
    await expect(card).toContainText('Interview scheduled');
    await expect(card).toContainText('30 min');
    await expect(card.getByRole('link', { name: 'Join call' })).toHaveAttribute('href', /meet\.jit\.si/);
    await expectNoAiWord(page);
  });

  test('company sees the booked interview; the client cancels and both cards update live', async ({ page, browser }) => {
    // Pooja is listed by Orbit.
    await page.goto('/login');
    await page.fill('input[name=email]', 'ravi@orbit.example.com');
    await page.fill('input[name=password]', 'Demo@12345');
    await page.press('input[name=password]', 'Enter');
    await page.waitForURL((u) => !u.pathname.startsWith('/login'));
    await page.goto('/company/inbox');
    await page.locator('.thread-list a', { hasText: 'Rahul' }).first().click();
    const card = page.locator('.interview-card').last();
    await expect(card).toContainText('Interview scheduled');
    await expect(card.getByRole('button', { name: 'Cancel interview' })).toBeVisible();

    const ctx = await browser.newContext();
    const client = await ctx.newPage();
    await login(client, 'client', '/client/chats');
    await client.locator('.thread-list a', { hasText: 'Pooja Iyer' }).first().click();
    await client.locator('.interview-card').last().getByRole('button', { name: 'Cancel interview' }).click();
    await client.locator('.interview-card').last().getByRole('button', { name: 'Yes, cancel' }).click();
    await expect(client.locator('.interview-card').last()).toContainText('Interview cancelled');
    // The company's open chat updates live.
    await expect(card).toContainText('Interview cancelled');
    await expect(page.locator('.day', { hasText: /cancelled by the client/ })).toBeVisible();
    // The slot is free to book again.
    await client.getByRole('button', { name: /schedule interview/i }).click();
    await expect(client.locator('.iv-slots button').first()).toBeVisible();
    await ctx.close();
  });

  test('company sees the message in its inbox and replies', async ({ page }) => {
    await login(page, 'company', '/company/inbox');
    await page.locator('.thread-list a').first().click();
    await expect(page.locator('.bubble').first()).toBeVisible();
    await page.fill('.chat-foot textarea', 'Sure, tomorrow 11 works for us.');
    await page.click('.chat-foot button[type=submit]');
    await expect(page.locator('.bubble').last()).toContainText('tomorrow 11 works');
  });

  test('client sees the company, replies, hires after the payment popup, and the company keeps the held amount', async ({ page, browser }) => {
    await login(page, 'client', '/client/chats');
    await page.locator('.thread-list a', { hasText: 'Pooja Iyer' }).first().click();
    await expect(page.locator('.chat-head')).toContainText('Orbit Tech Labs');
    await page.fill('.chat-foot textarea', 'Yes, Monday works. Thank you.');
    await page.click('.chat-foot button[type=submit]');
    await expect(page.locator('.bubble').last()).toContainText('Monday works');
    await page.locator('.deal-bar').getByRole('button', { name: /^hire$/i }).click();
    await expect(page.locator('.modal')).toContainText(/hiring fee/i);
    await expect(page.locator('.modal').getByRole('button', { name: /^pay .* and hire/i })).toBeDisabled();
    await page.locator('.co-agree input').check();
    await page.locator('.modal').getByRole('button', { name: /^pay .* and hire/i }).click();
    await expect(page.locator('.deal-bar')).toContainText(/you hired pooja iyer/i);
    await expect(page.locator('.chat-body')).toContainText(/hired this developer/i);
    const ctx = await browser.newContext({ baseURL: process.env.BASE_URL || 'http://localhost:3000' });
    const cp = await ctx.newPage();
    await cp.goto('/login');
    await cp.fill('input[name=email]', 'ravi@orbit.example.com');
    await cp.fill('input[name=password]', 'Demo@12345');
    await cp.press('input[name=password]', 'Enter');
    await cp.waitForURL((u) => !u.pathname.startsWith('/login'));
    await cp.goto('/company/billing');
    await expect(cp.locator('.app-main')).toContainText(/client hired · kept as fee/i);
    await ctx.close();
  });

  test('client writes a review; it waits for the admin and then goes live', async ({ page, browser }) => {
    await login(page, 'client', '/client/reviews');
    const form = page.locator('form.review-request', { hasText: 'Review Orbit Tech Labs' });
    await form.getByRole('radio', { name: '4 stars' }).click();
    await form.locator('textarea').fill('Orbit replied quickly and Pooja was a strong Angular developer for our project.');
    await form.getByRole('button', { name: /post review/i }).click();
    await expect(page.locator('.card', { hasText: 'Orbit Tech Labs' }).locator('.review-wait')).toContainText(/goes live shortly/i);
    const ctx = await browser.newContext({ baseURL: process.env.BASE_URL || 'http://localhost:3000' });
    const ap = await ctx.newPage();
    await login(ap, 'admin', '/admin/reviews?status=pending');
    const card = ap.locator('#main .card', { hasText: 'Pooja was a strong Angular developer' }).last();
    await card.getByRole('button', { name: 'Approve' }).click();
    await expect(ap.locator('#main')).not.toContainText('Pooja was a strong Angular developer');
    await ap.goto(ADMIN + '/admin/chat-alerts');
    await expect(ap.locator('tr', { hasText: '98765 43210' }).first()).toContainText(/phone number/i);
    await expect(ap.locator('tr', { hasText: '98765 43210' }).first().getByRole('button', { name: /suspend account/i })).toBeVisible();
    await ctx.close();
    await page.reload();
    await expect(page.locator('.card', { hasText: 'Orbit Tech Labs' }).locator('.badge')).toContainText(/approved/i);
  });

  test('company adds a developer, lists and marks hired', async ({ page }) => {
    await login(page, 'company', '/company/billing');
    await expect(page.locator('.app-main')).toContainText(/amounts held for shortlists/i);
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
