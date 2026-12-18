import { expect, test } from '@playwright/test';
import { ADMIN, expectNoAiWord, login } from './helpers';

/** Free resources (salary guide + hiring checklist): email to download, lead in admin, and the first blog articles. */
test.describe.serial('free resources and starter blog', () => {
  const email = `lead-${Date.now()}@brightcart.example.com`;

  test('resources page lists both PDFs and is linked from the footer', async ({ page }) => {
    await page.goto('/');
    await page.locator('.site-footer a[href="/resources"]').first().click();
    await expect(page).toHaveURL(/\/resources$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Free guides for hiring developers');
    await expect(page.getByRole('link', { name: 'Developer Salary Guide 2026 (India)' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Developer Hiring Checklist' })).toBeVisible();
    await expectNoAiWord(page);
  });

  test('personal email is refused, work email downloads the PDF', async ({ page }) => {
    await page.goto('/resources/developer-salary-guide');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Developer Salary Guide 2026 (India)');
    await expectNoAiWord(page);
    await page.fill('#r-name', 'Meera Shah');
    await page.fill('#r-email', 'meera@gmail.com');
    await page.fill('#r-company', 'Brightcart');
    await page.selectOption('#r-role', 'client');
    await page.getByRole('button', { name: 'Download free PDF' }).click();
    await expect(page.locator('#r-email-err')).toContainText('company email');

    await page.fill('#r-email', email);
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download free PDF' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('Developer-Salary-Guide-2026.pdf');
    const path = await file.path();
    const head = (await import('node:fs')).readFileSync(path!).subarray(0, 5).toString();
    expect(head).toBe('%PDF-');
    await expect(page.getByRole('heading', { name: 'Your download has started' })).toBeVisible();
    await expect(page.getByTestId('download-again')).toHaveAttribute('href', /\/api\/public\/resources\/developer-salary-guide\/file\?lead=/);
  });

  test('download link cannot be guessed', async ({ request }) => {
    const bad = await request.get('/api/public/resources/developer-salary-guide/file?lead=00000000-0000-0000-0000-000000000000&sig=00000000000000000000000000000000');
    expect(bad.status()).toBe(404);
    const unknown = await request.post('/api/public/resources/not-a-guide/lead', { data: { name: 'A B', email: 'a@acme.io', company: 'Acme', role: 'client' } });
    expect(unknown.status()).toBe(404);
  });

  test('checklist downloads too', async ({ page }) => {
    await page.goto('/resources/developer-hiring-checklist');
    await page.fill('#r-name', 'Meera Shah');
    await page.fill('#r-email', email);
    await page.fill('#r-company', 'Brightcart');
    await page.selectOption('#r-role', 'client');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download free PDF' }).click();
    expect((await download).suggestedFilename()).toBe('Developer-Hiring-Checklist.pdf');
  });

  test('admin sees the leads and can export them', async ({ page }) => {
    await login(page, 'admin', '/admin/resource-leads');
    await page.goto(ADMIN + '/admin/resource-leads');
    await expect(page.getByRole('heading', { name: 'Resource leads' })).toBeVisible();
    const row = page.locator('tr', { hasText: email });
    await expect(row).toHaveCount(2);
    await expect(row.first()).toContainText('Brightcart');
    await page.goto(ADMIN + '/admin/resource-leads?resource=developer-hiring-checklist');
    await expect(page.locator('tr', { hasText: email })).toHaveCount(1);
    await expect(page.locator('.adm-side a[href="/admin/resource-leads"]')).toBeVisible();
    const csv = await page.request.get(ADMIN + '/api/admin/resource-leads/export.csv');
    expect(csv.ok()).toBeTruthy();
    const text = await csv.text();
    expect(text.split('\n')[0]).toBe('createdAt,resource,name,email,company,role,downloads,lastSeenAt,sourcePath');
    expect(text).toContain(email);
  });

  test('leads API needs an admin', async ({ request }) => {
    expect((await request.get('/api/admin/resource-leads')).status()).toBeGreaterThanOrEqual(401);
  });

  test('starter blog articles are live and point to the free guides', async ({ page, request }) => {
    const slugs = [
      'developer-salaries-in-india-2026-what-to-budget-for-each-role',
      'the-developer-hiring-checklist-from-requirement-to-first-week',
      'bench-developer-freelancer-or-full-time-hire-which-one-fits-your-project',
      'how-to-interview-a-developer-in-45-minutes',
      '12-terms-to-agree-before-a-contract-developer-starts',
      'what-is-a-bench-developer-a-plain-guide-for-clients',
      'six-ways-it-companies-can-cut-the-cost-of-an-idle-bench',
    ];
    for (const s of slugs) expect((await request.get(`/api/public/blog/${s}`)).status()).toBe(200);
    const sitemap = await (await request.get('/sitemap.xml')).text();
    expect(sitemap).toContain('/resources/developer-salary-guide');
    expect(sitemap).toContain('/blog/how-to-interview-a-developer-in-45-minutes');

    await page.goto(`/blog/${slugs[0]}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Developer salaries in India 2026');
    await expectNoAiWord(page);
    await page.locator('article a[href="/resources/developer-salary-guide"]').first().click();
    await expect(page).toHaveURL(/\/resources\/developer-salary-guide$/);

    // No article says the old "half the slot fee" refund any more.
    await page.goto('/blog/getting-your-bench-listed-a-checklist-for-companies');
    await expect(page.locator('body')).not.toContainText('half the slot fee');
  });
});
