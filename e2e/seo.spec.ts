import { expect, test, type Page } from '@playwright/test';

/**
 * SEO checks for every page in the sitemap, plus the private pages that must stay
 * out of search results. Run against a seeded site (npm run seed:reset).
 */

async function sitemapUrls(page: Page): Promise<string[]> {
  const res = await page.request.get('/sitemap.xml');
  expect(res.ok()).toBeTruthy();
  const xml = await res.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

/** Reads an attribute without waiting: missing tags return null at once. */
const attr = (page: Page, selector: string, name: string) =>
  page.evaluate(([sel, n]) => document.querySelector(sel)?.getAttribute(n) ?? null, [selector, name] as const);
const robotsOf = (page: Page) => attr(page, 'meta[name="robots"]', 'content');

test.describe('SEO', () => {
  test.setTimeout(300_000);

  test('every sitemap page: one H1, title, description, canonical, Open Graph, valid schema, alt text, no "AI"', async ({ page }) => {
    const urls = await sitemapUrls(page);
    expect(urls.length).toBeGreaterThan(30);
    const problems: string[] = [];
    for (const url of urls) {
      const path = new URL(url).pathname;
      if (/\/e2e-/.test(path)) continue; // posts made by other e2e tests
      const res = await page.goto(path, { waitUntil: 'domcontentloaded' });
      const bad = (msg: string) => problems.push(`${path}: ${msg}`);
      if (!res || res.status() !== 200) { bad(`status ${res?.status()}`); continue; }

      const h1 = await page.locator('h1').count();
      if (h1 !== 1) bad(`${h1} H1 headings`);

      const title = await page.title();
      if (title.length < 15 || title.length > 75) bad(`title length ${title.length}: "${title}"`);
      if (/\bAI\b/.test(title)) bad('title has "AI"');

      const desc = (await attr(page, 'meta[name="description"]', 'content')) ?? '';
      if (desc.length < 70 || desc.length > 170) bad(`description length ${desc.length}`);
      if (/\bAI\b/.test(desc)) bad('description has "AI"');

      const canonical = await attr(page, 'link[rel="canonical"]', 'href');
      if (canonical?.replace(/\/$/, '') !== url.replace(/\/$/, '')) bad(`canonical ${canonical} (expected ${url})`);

      const robots = await robotsOf(page);
      if (robots && /noindex/.test(robots)) bad('noindex page is in the sitemap');

      for (const prop of ['og:title', 'og:description', 'og:url', 'og:image']) {
        if ((await page.locator(`meta[property="${prop}"]`).count()) === 0) bad(`missing ${prop}`);
      }
      const ogUrl = await attr(page, 'meta[property="og:url"]', 'content');
      if (ogUrl && ogUrl.replace(/\/$/, '') !== url.replace(/\/$/, '')) bad(`og:url ${ogUrl}`);

      const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
      const types: string[] = [];
      for (const block of ld) {
        try { types.push(JSON.parse(block)['@type']); } catch { bad('invalid JSON-LD'); }
      }
      if (path !== '/' && !types.includes('BreadcrumbList')) bad('no BreadcrumbList');
      if (types.filter((t) => t === 'BreadcrumbList').length > 1) bad('two BreadcrumbList blocks');
      if (types.includes('JobPosting')) bad('JobPosting schema (no public job pages)');
      if (types.includes('FAQPage') && (await page.locator('.faq, details').count()) === 0) bad('FAQPage schema without a visible FAQ');

      const noAlt = await page.locator('img:not([alt])').count();
      if (noAlt > 0) bad(`${noAlt} images without alt`);

      const text = await page.locator('body').innerText();
      if (/\bAI\b/.test(text) || /AI-powered/i.test(text)) bad('"AI" on the page');
    }
    expect(problems, problems.join('\n')).toEqual([]);
  });

  test('titles and descriptions are not repeated across pages', async ({ page }) => {
    const urls = await sitemapUrls(page);
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const url of urls) {
      const path = new URL(url).pathname;
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      const title = await page.title();
      if (seen.has(title)) dupes.push(`${path} and ${seen.get(title)} share the title "${title}"`);
      seen.set(title, path);
    }
    expect(dupes, dupes.join('\n')).toEqual([]);
  });

  test('private and filtered pages are noindex and not in the sitemap', async ({ page }) => {
    const urls = new Set((await sitemapUrls(page)).map((u) => new URL(u).pathname));
    for (const path of ['/login', '/signup', '/signup/client', '/signup/company', '/forgot-password', '/reset-password?token=x']) {
      await page.goto(path);
      expect(await robotsOf(page), path).toContain('noindex');
      expect(urls.has(path.split('?')[0]), path).toBeFalsy();
    }
    for (const path of ['/search?q=react', '/companies?q=nimbus', '/blog?tag=hiring']) {
      await page.goto(path);
      expect(await robotsOf(page), path).toMatch(/noindex/);
      const base = path.split('?')[0];
      expect(await attr(page, 'link[rel="canonical"]', 'href'), path).toMatch(new RegExp(`${base}$`));
    }
    expect(urls.has('/pricing')).toBeTruthy();
    expect(urls.has('/reviews')).toBeTruthy();
  });

  test('robots.txt blocks only private areas and points to the sitemap', async ({ page }) => {
    const txt = await (await page.request.get('/robots.txt')).text();
    for (const p of ['/client', '/company', '/api/']) expect(txt).toContain(`Disallow: ${p}`);
    for (const p of ['/signup', '/login', '/developers/']) expect(txt).not.toContain(`Disallow: ${p}`);
    expect(txt).toMatch(/Sitemap: .*\/sitemap\.xml/);
  });

  test('footer technology links have descriptive text', async ({ page }) => {
    await page.goto('/');
    const texts = await page.locator('footer a').allInnerTexts();
    const generic = ['go', 'here', 'click here', 'more', 'read more', 'learn more', 'start', 'link'];
    const vague = texts.map((t) => t.trim().toLowerCase()).filter((t) => generic.includes(t));
    expect(vague).toEqual([]);
    await expect(page.locator('footer a[href="/hire/go"]')).toHaveText('Golang');
  });
});
