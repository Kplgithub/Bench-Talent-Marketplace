import { test, expect, type Browser, type Page } from '@playwright/test';
import { ADMIN, expectNoAiWord } from './helpers';

/**
 * 48-hour replacement guarantee and the developer Verified badge, end to end on a phone (Pixel 7).
 * Screenshots go to e2e/screenshots/guarantee.
 */
const DIR = 'e2e/screenshots/guarantee';
const BASE = process.env.BASE_URL || 'http://localhost:3000';
const shot = (page: Page, name: string, fullPage = true) => page.screenshot({ path: `${DIR}/${name}.png`, fullPage, animations: 'disabled' });

async function signIn(browser: Browser, email: string, password = 'Demo@12345') {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('/login');
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', password);
  await page.press('input[name=password]', 'Enter');
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  return page;
}

async function mockPay(page: Page, order: { razorpayOrderId: string }) {
  const sig = await (await page.request.post('/api/payments/mock-pay', { data: { razorpayOrderId: order.razorpayOrderId } })).json();
  expect((await page.request.post('/api/payments/verify', { data: sig })).ok()).toBeTruthy();
}

test.describe.configure({ mode: 'serial' });

test('guarantee: hire, ask for a replacement, company offers one, replacement hire is free', async ({ browser }) => {
  test.setTimeout(180_000);
  const company = await signIn(browser, 'priya@nimbus.example.com');
  const client = await signIn(browser, 'fatima@client.example.com');

  // Two listed Nimbus developers this client has not shortlisted yet.
  const devs = (await (await company.request.get('/api/company/developers')).json()).developers.filter((d: any) => d.status === 'listed');
  const mine = new Set(((await (await client.request.get('/api/client/shortlist')).json()).developers as any[]).map((d) => d.id));
  const free = devs.filter((d: any) => !mine.has(d.id));
  expect(free.length, 'two free Nimbus developers').toBeGreaterThanOrEqual(2);
  const [first, second] = free;

  // Shortlist, company opens the chat (held payment).
  expect((await client.request.post(`/api/client/shortlist/${first.id}`)).status()).toBe(201);
  const reqs = (await (await company.request.get('/api/company/requests')).json()).requests;
  const r = reqs.find((x: any) => x.developerId === first.id && x.status === 'pending');
  const u = await (await company.request.post(`/api/company/requests/${r.id}/unlock`)).json();
  await mockPay(company, u.order);

  // Shortlist page shows the guarantee note.
  await client.goto('/client/shortlist');
  await expect(client.getByText('48-hour replacement guarantee').first()).toBeVisible();
  await shot(client, '01-client-shortlist-guarantee-m', false);
  await expectNoAiWord(client);

  // Hire popup shows the guarantee, then hire (mock payment).
  const thread = await (await client.request.post('/api/chat/threads', { data: { developerId: first.id } })).json();
  const threadId = thread.threadId;
  await client.goto(`/client/chats/${threadId}`);
  await client.getByRole('button', { name: 'Hire' }).click();
  const dialog = client.getByRole('dialog');
  await expect(dialog.getByText('48-hour replacement guarantee')).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Conditions' })).toHaveAttribute('href', '/how-it-works#guarantee');
  await shot(client, '02-hire-popup-guarantee-m', false);
  await dialog.locator('.co-agree input').check();
  await dialog.locator('.co-pay').click();
  await expect(client.getByRole('button', { name: 'Ask for a replacement' })).toBeVisible({ timeout: 15_000 });
  await expect(client.getByText(/Replacement guarantee until/)).toBeVisible();
  await shot(client, '03-client-hired-guarantee-m', false);

  // Ask for a replacement.
  await client.getByRole('button', { name: 'Ask for a replacement' }).click();
  const rep = client.getByRole('dialog');
  await rep.getByLabel('The developer is not a fit for the work').check();
  await rep.getByLabel(/Anything the company should know/).fill('Need stronger React and Node skills.');
  await shot(client, '04-ask-replacement-m', false);
  await rep.getByRole('button', { name: 'Send request' }).click();
  await expect(client.getByText(/You asked for a replacement/)).toBeVisible();
  await shot(client, '05-client-replacement-asked-m', false);

  // Company offers a replacement from its bench.
  await company.goto('/company/requests');
  const claim = company.locator('[data-claim]').first();
  await expect(claim.getByText(`Replace ${first.name}`)).toBeVisible();
  await shot(company, '06-company-replacement-request-m', false);
  await claim.locator('select').selectOption(second.id);
  await claim.getByRole('button', { name: 'Offer as replacement' }).click();
  await company.waitForURL(/\/company\/inbox\//);
  await shot(company, '07-company-replacement-chat-m', false);

  // Client: the replacement chat is open and hiring costs nothing.
  await client.goto('/client/shortlist');
  const t2 = await (await client.request.post('/api/chat/threads', { data: { developerId: second.id } })).json();
  await client.goto(`/client/chats/${t2.threadId}`);
  await expect(client.locator('.gt-pill', { hasText: 'Replacement' })).toBeVisible();
  await client.getByRole('button', { name: 'Hire' }).click();
  const d2 = client.getByRole('dialog');
  await expect(d2.getByText('Replacement hire: no fee')).toBeVisible();
  await expect(d2.getByRole('button', { name: 'Confirm hire' })).toBeVisible();
  await shot(client, '08-replacement-hire-free-m', false);
  await d2.locator('.co-agree input').check();
  await d2.getByRole('button', { name: 'Confirm hire' }).click();
  await expect(client.getByText(`You hired ${second.name}`)).toBeVisible({ timeout: 15_000 });
  await expectNoAiWord(client);

  // Admin sees the claim.
  const admin = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
  await admin.goto(`${ADMIN}/login`);
  await admin.fill('input[name=email]', process.env.SEED_ADMIN_EMAIL || 'admin@example.com');
  await admin.fill('input[name=password]', process.env.SEED_ADMIN_PASSWORD || 'Admin@12345');
  await admin.press('input[name=password]', 'Enter');
  await admin.waitForURL((x) => !x.pathname.startsWith('/login'));
  await admin.goto(`${ADMIN}/admin/replacements`);
  await expect(admin.getByText('Replacement hired').first()).toBeVisible();
  await shot(admin, '09-admin-replacements-m', false);
});

test('how it works explains the guarantee with clear conditions', async ({ page }) => {
  await page.goto('/how-it-works#guarantee');
  const sec = page.locator('#guarantee');
  await expect(sec.getByText('Conditions')).toBeVisible();
  await expect(sec.getByText(/14 days from the day you press Hire/)).toBeVisible();
  await expect(sec.getByText(/full held amount back/)).toBeVisible();
  await sec.scrollIntoViewIfNeeded();
  await sec.screenshot({ path: `${DIR}/10-how-it-works-guarantee-m.png`, animations: 'disabled' });
  await expectNoAiWord(page);
});

test('verified badge: company sends ID + skill test and an intro video, admin approves, clients see badge and video', async ({ browser }) => {
  test.setTimeout(180_000);
  const company = await signIn(browser, 'ravi@orbit.example.com');
  const devs = (await (await company.request.get('/api/company/developers')).json()).developers.filter((d: any) => d.status === 'listed' && !d.verified);
  expect(devs.length).toBeGreaterThan(0);
  const dev = devs[0];

  await company.goto(`/company/developers/${dev.id}`);
  const box = company.getByTestId('dev-verify');
  await expect(box.getByRole('button', { name: 'Send for verification' })).toBeDisabled();
  // Add the skill test in the profile form.
  await company.fill('#d-test', 'https://www.hackerrank.com/certificates/e2e-check');
  await company.fill('#d-test-note', 'React, 90th percentile, Dec 2026');
  await company.getByRole('button', { name: 'Save changes' }).click();
  await expect(box.getByRole('link', { name: 'added' })).toBeVisible({ timeout: 15_000 });
  await box.locator('#dv-file').setInputFiles({ name: 'pan-card.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF') });
  await box.getByRole('button', { name: 'Send for verification' }).click();
  await expect(box.getByText(/Waiting for our team to check/)).toBeVisible();
  await box.scrollIntoViewIfNeeded();
  await box.screenshot({ path: `${DIR}/11-company-verify-sent-m.png`, animations: 'disabled' });

  // Intro video upload (a tiny MP4 header is enough for the type check).
  const iv = company.getByTestId('intro-video');
  await company.getByTestId('intro-video-file').setInputFiles({ name: 'intro.mp4', mimeType: 'video/mp4', buffer: Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypmp42'), Buffer.alloc(400, 1)]) });
  await expect(iv.getByText('Video uploaded.')).toBeVisible();
  await expect(iv.locator('video')).toHaveCount(1);
  await iv.screenshot({ path: `${DIR}/12-company-intro-video-m.png`, animations: 'disabled' });

  // Admin approves.
  const admin = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
  await admin.goto(`${ADMIN}/login`);
  await admin.fill('input[name=email]', process.env.SEED_ADMIN_EMAIL || 'admin@example.com');
  await admin.fill('input[name=password]', process.env.SEED_ADMIN_PASSWORD || 'Admin@12345');
  await admin.press('input[name=password]', 'Enter');
  await admin.waitForURL((x) => !x.pathname.startsWith('/login'));
  await admin.goto(`${ADMIN}/admin/developer-verifications`);
  const row = admin.locator(`tr[data-dev="${dev.id}"]`);
  await expect(row.getByRole('link', { name: 'pan-card.pdf' })).toBeVisible();
  await shot(admin, '13-admin-developer-badges-m', false);
  await row.getByRole('button', { name: 'Approve' }).click();
  await expect(admin.locator(`tr[data-dev="${dev.id}"]`).getByRole('button', { name: 'Remove badge' })).toBeVisible({ timeout: 15_000 });

  // Client sees the badge and the intro video; search filter shows verified only.
  const client = await signIn(browser, 'rahul@client.example.com');
  await client.goto(`/developers/${dev.id}`);
  await expect(client.locator('h1 .verified-mark')).toBeVisible();
  await expect(client.getByRole('heading', { name: 'Intro video' })).toBeVisible();
  await expect(client.locator('video')).toHaveCount(1);
  await shot(client, '14-client-profile-verified-video-m', false);
  await client.goto('/search?q=developer&verified=1');
  await expect(client.getByLabel(/Verified developers only/)).toBeChecked();
  const cards = client.locator('.fd-card');
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBe(await client.locator('.fd-card .fd-verified').count());
  await shot(client, '15-search-verified-only-m', false);
  await expectNoAiWord(client);

  // A visitor only sees that a video exists.
  const visitor = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
  await visitor.goto(`${BASE}/developers/${dev.id}`);
  await expect(visitor.getByText("Sign in to watch the developer's short intro video.")).toBeVisible();
  await expect(visitor.locator('video')).toHaveCount(0);
});
