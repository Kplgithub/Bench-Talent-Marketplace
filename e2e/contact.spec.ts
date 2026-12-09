import { test, expect } from '@playwright/test';

test.describe('contact page', () => {
  test('shows email only, SEO tags and schema, no phone number', async ({ page }) => {
    await page.goto('/contact');
    await expect(page.locator('h1')).toHaveText('Contact us');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page).toHaveTitle(/Contact us/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /reply within one working day/);
    await expect(page.locator('main a[href^="mailto:"]').first()).toBeVisible();
    await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
    await expect(page.locator('#c-phone, input[type="tel"]')).toHaveCount(0);
    const schema = (await page.locator('script[type="application/ld+json"]').allTextContents()).join(' ');
    expect(schema).toContain('"ContactPage"');
    expect(schema).toContain('"FAQPage"');
    expect(schema).toContain('"BreadcrumbList"');
    expect(schema).not.toContain('telephone');
    await expect(page.locator('main')).not.toContainText(/\bAI\b/);
  });

  test('topic card picks the topic, personal email is refused, a work email goes through', async ({ page }) => {
    await page.goto('/contact');
    await page.locator('.ct-topic', { hasText: 'Listing our bench' }).click();
    await expect(page.locator('#c-topic')).toHaveValue('list');
    await expect(page.locator('#c-role')).toHaveValue('company');

    await page.fill('#c-name', 'Neha Verma');
    await page.fill('#c-email', 'neha@gmail.com');
    await page.fill('#c-company', 'Brightcode Labs');
    await page.fill('#c-message', 'We have six React developers free next month.');
    await page.locator('#c-email').blur();
    await expect(page.locator('#c-email-err')).toContainText('official company email');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.locator('.ct-sent')).toHaveCount(0);

    await page.fill('#c-email', 'neha@brightcodelabs.com');
    await expect(page.locator('#c-email-err')).toHaveCount(0);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.locator('.ct-sent')).toContainText('Thanks, your message is with us');
  });

  test('the API refuses a personal email too', async ({ request }) => {
    const api = process.env.API_URL || 'http://localhost:4000';
    const r = await request.post(`${api}/api/public/contact`, { data: { name: 'Test', email: 'x@yahoo.com', company: 'Acme', role: 'client', topic: 'hire', message: 'Hello from the test' } });
    expect(r.status()).toBe(400);
  });
});

test.describe('contact page on a phone', () => {
  test.use({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });

  test('fits the screen and shows the form before the side box', async ({ page }) => {
    await page.goto('/contact');
    await expect(page.locator('h1')).toHaveText('Contact us');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    // Both boxes render after hydration; boundingBox() returns null until they are in the layout.
    await expect(page.locator('.ct-form-card')).toBeVisible();
    await expect(page.locator('.ct-side-box')).toBeVisible();
    const form = await page.locator('.ct-form-card').boundingBox();
    const side = await page.locator('.ct-side-box').boundingBox();
    expect(form!.y).toBeLessThan(side!.y);
  });
});
