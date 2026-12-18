import { expect, test } from '@playwright/test';
import { ADMIN, expectNoAiWord, login } from './helpers';

/**
 * Leads & demand: a visitor arrives from a LinkedIn campaign link, searches, signs up, shortlists and
 * writes in. The admin then sees that lead under LinkedIn and the campaign, React under skills in
 * demand, and the shortlist in the shortlist-to-hire funnel.
 */
test.describe('leads and demand analytics', () => {
  test('a lead is tied to where it came from and shows on the admin page', async ({ browser }) => {
    const run = Date.now().toString(36);
    const campaign = `e2e-${run}`;
    const visitor = await browser.newContext();
    const page = await visitor.newPage();

    // 1. First page of the session is reported once, with the campaign link.
    const visit = page.waitForResponse((r) => r.url().endsWith('/api/public/visit') && r.request().method() === 'POST');
    await page.goto(`/hire/react?utm_source=linkedin&utm_campaign=${campaign}`);
    expect((await visit).status()).toBe(201);
    const stored = await page.evaluate(() => localStorage.getItem('unb_first_visit'));
    expect(stored).toBeTruthy();
    const visitId = JSON.parse(stored!).id as string;

    // Later pages in the same session are not counted again.
    let extra = 0;
    page.on('request', (r) => { if (r.url().endsWith('/api/public/visit')) extra++; });
    await page.goto('/search?q=React%20developer');
    await expect(page.locator('.fd-card').first()).toBeVisible();
    expect(extra).toBe(0);

    // 2. Sign up as a client; the account keeps the first visit.
    const company = `Leadcheck${run}`;
    await page.goto('/signup/client');
    await page.fill('input[name=name]', 'Kiran Lead');
    await page.fill('input[name=companyName]', company);
    await page.fill('input[name=email]', `kiran@${company.toLowerCase()}.com`);
    await page.fill('input[name=password]', 'Leadcheck@2026');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/signup'));

    // 3. Shortlist a React developer and write in through the contact form.
    const found = await (await page.request.get('/api/public/search?skill=react&limit=5')).json();
    const dev = found.all[0];
    expect(dev?.id).toBeTruthy();
    expect((await page.request.post(`/api/client/shortlist/${dev.id}`)).status()).toBe(201);
    const contact = await page.request.post('/api/public/contact', { data: { name: 'Kiran Lead', email: `kiran@${company.toLowerCase()}.com`, company, role: 'client', topic: 'hire', message: 'We need two React developers next month.', visitId } });
    expect(contact.status()).toBe(201);
    await visitor.close();

    // 4. Admin sees the lead under LinkedIn, the campaign, React demand and the funnel.
    const admin = await browser.newPage();
    await login(admin, 'admin', '/admin/analytics?days=7');
    await expect(admin.getByRole('heading', { name: 'Leads & demand', level: 1 })).toBeVisible();
    for (const h of ['Visits per day', 'Leads per day', 'Where leads come from', 'Campaign links', 'First page opened', 'Skills in demand', 'Cities', 'Searches with no results', 'Shortlist to hire']) {
      await expect(admin.getByRole('heading', { name: h })).toBeVisible();
    }
    const linkedin = admin.getByTestId('la-sources').locator('tr', { has: admin.locator('td.la-name', { hasText: /^LinkedIn$/ }) });
    await expect(linkedin).toBeVisible();
    const cells = await linkedin.locator('td:not(.la-name)').allInnerTexts();
    // Visits, client sign ups, company sign ups, contact forms, rate, requirements, shortlists, hires
    expect(Number(cells[0])).toBeGreaterThanOrEqual(1);
    expect(Number(cells[1])).toBeGreaterThanOrEqual(1);
    expect(Number(cells[3])).toBeGreaterThanOrEqual(1);
    expect(Number(cells[6])).toBeGreaterThanOrEqual(1);
    await expect(admin.locator('tr', { has: admin.locator('td.la-name', { hasText: campaign }) })).toBeVisible();
    await expect(admin.locator('td.la-path', { hasText: '/hire/react' })).toBeVisible();
    await expect(admin.getByTestId('la-skills').locator('td.la-name', { hasText: /^React/ })).toBeVisible();
    await expect(admin.getByTestId('la-funnel')).toContainText('Shortlisted');
    await expectNoAiWord(admin);

    // The sidebar links here, and the CSV download works.
    const side = admin.locator('.adm-side');
    if (await side.isVisible()) await expect(side.getByRole('link', { name: 'Leads & demand' })).toBeVisible();
    const csv = await admin.request.get(`${ADMIN}/api/admin/analytics/export.csv?type=sources&days=7`);
    expect(csv.status()).toBe(200);
    expect(await csv.text()).toMatch(/^source,visits,clients,companies,contacts,leads/);
    await admin.close();
  });

  test('search robots are not counted and the page is admin only', async ({ request }) => {
    const bot = await request.post('/api/public/visit', { headers: { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' }, data: { path: '/' } });
    expect((await bot.json()).visitId).toBeNull();
    expect((await request.get('/api/admin/analytics')).status()).toBe(401);
    // A made-up visit id on sign up is ignored, not an error.
    const run = Date.now().toString(36);
    const r = await request.post('/api/auth/signup/client', { data: { name: 'Fake Visit', companyName: `Fakevisit${run}`, email: `a@fakevisit${run}.com`, password: 'Fakevisit@2026', visitId: '00000000-0000-0000-0000-000000000000' } });
    expect(r.status()).toBe(201);
  });
});
