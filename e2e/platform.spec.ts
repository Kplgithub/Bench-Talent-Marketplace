import { test, expect } from '@playwright/test';
import { expectNoAiWord, login, ADMIN } from './helpers';

const title = `E2E article ${Date.now()}`;

test.describe.serial('blog, hiring and platform features', () => {
  test('public blog lists articles, opens one, records a view', async ({ page, request }) => {
    await page.goto('/blog');
    await expect(page.locator('.post-card').first()).toBeVisible();
    await expectNoAiWord(page);
    // More articles than fit on the first page now, so find this one with the blog search.
    await page.goto('/blog?q=bench%20developer%207%20days');
    await page.locator('.post-card', { hasText: 'How to hire a bench developer in 7 days' }).first().click();
    await expect(page.locator('h1')).toContainText('How to hire a bench developer');
    await expect(page.locator('script[type="application/ld+json"]').first()).toBeAttached();
    await expect(page.getByRole('link', { name: 'WhatsApp' })).toBeVisible();
    // The tracker posts a view, then the beacon reports read time and scroll.
    const before = (await (await request.get('/api/public/blog/how-to-hire-a-bench-developer-in-7-days')).json()).post.viewCount;
    await page.reload();
    await expect.poll(async () => (await (await request.get('/api/public/blog/how-to-hire-a-bench-developer-in-7-days')).json()).post.viewCount).toBeGreaterThan(before);
    const rss = await request.get('/blog/feed.xml');
    expect(rss.ok()).toBeTruthy();
    expect(await rss.text()).toContain('<rss');
    expect(await (await request.get('/sitemap.xml')).text()).toContain('/blog/how-to-hire-a-bench-developer-in-7-days');
  });

  test('blog search and category filter', async ({ page }) => {
    await page.goto('/blog?q=zzzqqxx');
    await expect(page.locator('.post-card')).toHaveCount(0);
    await page.goto('/blog?q=interview');
    await expect(page.locator('.post-card').first()).toBeVisible();
    await page.goto('/blog?category=product-updates');
    await expect(page.locator('.post-card')).toHaveCount(1);
  });

  test('admin writes, schedules and publishes an article, and sees analytics', async ({ page, request }) => {
    await login(page, 'admin', '/admin/blog/new');
    await page.fill('#bp-title', title);
    await page.fill('#bp-excerpt', 'A short test summary for the end to end run.');
    await page.locator('#bp-body').click();
    await page.keyboard.type('This is the body of the test article. It has enough words to count.');
    await page.getByRole('button', { name: 'Save as draft' }).click();
    await page.waitForURL(/\/admin\/blog\/[0-9a-f-]{36}/);
    // Draft is not public.
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    expect((await request.get(`/api/public/blog/${slug}`)).status()).toBe(404);
    // Schedule for the future: still not public.
    const later = new Date(Date.now() + 3 * 86400_000);
    const pad = (n: number) => String(n).padStart(2, '0');
    await page.fill('#bp-when', `${later.getFullYear()}-${pad(later.getMonth() + 1)}-${pad(later.getDate())}T10:00`);
    await page.getByRole('button', { name: 'Schedule' }).click();
    await expect(page.locator('.form-success')).toContainText('Scheduled');
    expect((await request.get(`/api/public/blog/${slug}`)).status()).toBe(404);
    // Publish now.
    await page.fill('#bp-when', '');
    await page.getByRole('button', { name: 'Publish now' }).click();
    await expect(page.locator('.form-success')).toBeVisible();
    await expect.poll(async () => (await request.get(`/api/public/blog/${slug}`)).status()).toBe(200);
    await page.goto(ADMIN + '/admin/blog/analytics?days=30');
    await expect(page.locator('.stat-row')).toContainText('Views');
    await expect(page.locator('.chart svg').first()).toBeVisible();
    expect((await page.request.get(ADMIN + '/api/admin/blog/analytics/export.csv?type=posts&days=30')).ok()).toBeTruthy();
    await page.goto(ADMIN + '/admin/blog');
    await page.locator('tr', { hasText: title }).getByRole('button', { name: 'Delete' }).click();
  });

  test('blog scripts are stripped from the article body', async ({ page, request }) => {
    await login(page, 'admin', '/admin/blog/new');
    const r = await page.request.post(ADMIN + '/api/admin/blog/posts', { data: { title: 'Sanitise test post', bodyHtml: '<p>ok</p><script>window.__x=1</script><img src=x onerror="window.__x=1">', status: 'published' } });
    expect(r.ok()).toBeTruthy();
    const body = (await r.json()).post;
    expect(body.bodyHtml).not.toMatch(/script|onerror/i);
    await page.request.delete(ADMIN + `/api/admin/blog/posts/${body.id}`);
  });

  test('client filters by budget and availability and sees rate on cards', async ({ page }) => {
    await page.goto('/search?q=developer');
    await expect(page.locator('.filter-row')).toBeVisible();
    await expect(page.locator('.dev-card').first()).toBeVisible();
    await expect(page.locator('.dev-card .avail').first()).toBeVisible();
    await page.getByLabel('Maximum monthly rate in rupees').fill('100000');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page).toHaveURL(/budget=100000/);
    const r = await page.request.get('/api/public/search?q=developer&budget=100000&limit=50');
    const all = (await r.json()).all as any[];
    for (const d of all) if (d.rates?.monthlyPaise) expect(d.rates.monthlyPaise).toBeLessThanOrEqual(10000000);
  });

  test('client sends an offer, company accepts, client then completes the hire from the chat', async ({ page, browser }) => {
    await login(page, 'client', '/client/chats');
    await page.locator('.thread-list a', { hasText: 'Rohit Verma' }).first().click();
    await page.getByRole('button', { name: 'Send offer' }).click();
    const start = new Date(Date.now() + 7 * 86400_000);
    const pad = (n: number) => String(n).padStart(2, '0');
    await page.fill('#of-start', `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`);
    await page.fill('#of-months', '4');
    await page.fill('#of-rate', '160000');
    await page.locator('.modal').getByRole('button', { name: 'Send offer' }).click();
    await expect(page.locator('.offer-card').last()).toContainText('Waiting for reply');
    await expect(page.locator('.offer-card').last()).toContainText('4 months');

    const ctx = await browser.newContext();
    const cp = await ctx.newPage();
    await login(cp, 'company', '/company/inbox');
    await cp.locator('.thread-list a', { hasText: 'Rohit Verma' }).first().click();
    await expect(cp.locator('.offer-card').last()).toContainText('Waiting for reply');
    await cp.getByRole('button', { name: 'Accept offer' }).click();
    await expect(cp.locator('.offer-card').last()).toContainText('Accepted');
    await ctx.close();
    await page.reload();
    await expect(page.locator('.offer-card').last()).toContainText('Accepted');
    await expect(page.locator('.offer-card').last()).toContainText(/press hire/i);
  });

  test('client posts a requirement and company sends a proposal', async ({ page, browser }) => {
    await login(page, 'client', '/client/requirements/new');
    await page.fill('#rq-title', 'React developer for a clinic booking app');
    await page.fill('#rq-desc', 'We need a React developer for six months to extend a clinic booking app. Remote, IST hours, daily standups with our team.');
    const tags = page.locator('input[list^="tags-"]');
    await tags.fill('React'); await tags.press('Enter');
    await page.getByRole('button', { name: 'Post requirement' }).click();
    await page.waitForURL(/\/client\/requirements\/[0-9a-f-]{36}/);
    await expect(page.locator('.form-success')).toContainText('Posted');
    const reqUrl = page.url().split('?')[0];

    const ctx = await browser.newContext();
    const cp = await ctx.newPage();
    await login(cp, 'company', '/company/requirements');
    const card = cp.locator('article', { hasText: 'React developer for a clinic booking app' });
    await card.getByRole('button', { name: 'Propose a developer' }).click();
    await card.getByLabel('Developer').selectOption({ label: 'Sneha Kulkarni' });
    await card.locator('textarea').fill('Sneha has built a similar booking app and can start on Monday.');
    await card.getByRole('button', { name: 'Send proposal' }).click();
    await expect(card).toContainText('You proposed');
    await ctx.close();

    await page.goto(reqUrl);
    await expect(page.locator('article', { hasText: 'Sneha' })).toBeVisible();
    const shortlisted = page.waitForResponse((r) => r.url().includes('/api/client/proposals/') && r.url().endsWith('/status'));
    await page.getByRole('button', { name: 'Shortlist' }).first().click();
    await shortlisted;
    await page.goto('/client/shortlist');
    await expect(page.locator('.dev-card', { hasText: 'Sneha' })).toBeVisible();
  });

  test('client compares shortlisted developers side by side', async ({ page }) => {
    await login(page, 'client', '/client/shortlist');
    const boxes = page.locator('label.checkbox input[type=checkbox]');
    await boxes.nth(0).check();
    await boxes.nth(1).check();
    await page.getByRole('button', { name: 'Compare side by side' }).click();
    await page.waitForURL(/\/client\/compare\?ids=/);
    await expect(page.locator('table.compare thead th')).toHaveCount(3);
    await expect(page.locator('table.compare')).toContainText('Monthly rate');
  });

  test('saved search alert can be turned on', async ({ page }) => {
    await login(page, 'client', '/client/searches');
    const box = page.getByLabel('Email alert').first();
    // Wait for the save to finish before reloading, or the reload can beat the request.
    const saved = page.waitForResponse((r) => r.url().includes('/alert') && r.request().method() === 'PUT');
    await box.check();
    await saved;
    await expect(box).toBeChecked();
    await page.reload();
    await expect(page.getByLabel('Email alert').first()).toBeChecked();
  });

  test('company analytics, featured listing, verification and team', async ({ page }) => {
    await login(page, 'company', '/company/analytics');
    await expect(page.locator('.stat-row')).toContainText('Search appearances');
    await expect(page.locator('table')).toContainText('Developer');
    // Feature one developer from the developer page (paid, mock payment in test mode).
    await page.goto('/company/developers?status=listed');
    await page.locator('table a', { hasText: /\w/ }).first().click();
    await page.getByRole('button', { name: /Feature for 30 days/ }).click();
    await expect(page.locator('.form-success').filter({ hasText: 'now featured' })).toBeVisible();
    await expect(page.getByText(/Featured until/)).toBeVisible();
    // The company-level boost is still available through the API; it keeps the company ranking test below honest.
    const fo = await (await page.request.post('/api/company/billing/featured')).json();
    const sig = await (await page.request.post('/api/payments/mock-pay', { data: { razorpayOrderId: fo.order.razorpayOrderId } })).json();
    expect((await page.request.post('/api/payments/verify', { data: sig })).ok()).toBeTruthy();
    await page.goto('/company/profile');
    await expect(page.getByRole('heading', { name: /Verify your company/ })).toBeVisible();
    await page.goto('/company/team');
    await page.fill('#tm-name', 'Team Member E2E');
    await page.fill('#tm-email', `team.${Date.now()}@nimbus.example.com`);
    await page.getByRole('button', { name: 'Send invite' }).click();
    await expect(page.locator('.form-success')).toContainText('Invite sent');
    await expect(page.locator('table')).toContainText('Team Member E2E');
  });

  test('featured company shows a label and ranks first', async ({ page }) => {
    const r = await page.request.get('/api/public/companies?sort=best');
    const first = (await r.json()).companies[0];
    expect(first.featured).toBe(true);
    // The companies page is cached for 30 seconds, so allow it to refresh.
    await expect(async () => { await page.goto('/companies'); await expect(page.locator('.dir-card').first()).toContainText('Featured', { timeout: 1000 }); }).toPass({ timeout: 45000, intervals: [3000] });
  });

  test('admin: verification queue, reports, notifications', async ({ page }) => {
    await login(page, 'admin', '/admin/verifications');
    await expect(page.getByRole('heading', { name: /Waiting for review/ })).toBeVisible();
    await page.goto(ADMIN + '/admin/reports');
    await expect(page.locator('.stat-row')).toContainText('Payments received');
    expect((await page.request.get(ADMIN + '/api/admin/reports/export.csv?type=payments')).ok()).toBeTruthy();
    await page.goto(ADMIN + '/admin/notifications');
    await expect(page.locator('h1')).toContainText('WhatsApp and SMS');
    await page.getByLabel('Send as SMS').check();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('.form-success')).toBeVisible();
    await page.getByLabel('Send as SMS').uncheck();
    await page.getByRole('button', { name: 'Save' }).click();
  });

  test('login page works without social keys and the API reports providers', async ({ page, request }) => {
    expect(await (await request.get('/api/auth/providers')).json()).toEqual({ google: false, linkedin: false });
    await page.goto('/login?error=oauth_not_configured');
    await expect(page.locator('.form-error')).toContainText('not set up');
    await expect(page.getByText('Continue with Google')).toHaveCount(0);
    const r = await request.get('/api/auth/oauth/google/start', { maxRedirects: 0 });
    expect([302, 307]).toContain(r.status());
  });
});
