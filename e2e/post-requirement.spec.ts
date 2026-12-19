import { test, expect, type Page } from '@playwright/test';
import { ADMIN, expectNoAiWord, login } from './helpers';

/** Fills the one-minute "Post a requirement" form as a visitor. */
async function fillLead(page: Page, email: string) {
  await page.selectOption('#prq-years', '2');
  await page.fill('#prq-budget', '500000');
  await page.fill('#prq-city', 'Pune');
  await page.fill('#prq-name', 'Neha Kapoor');
  await page.fill('#prq-company', 'Acme Fin');
  await page.fill('#prq-email', email);
}

test.describe('post a requirement without an account', () => {
  test('a visitor sees matching developers straight away, with the company hidden', async ({ page }) => {
    await page.goto('/post-requirement?skill=React');
    await expect(page.locator('h1')).toContainText('Tell us which developer you need');
    await expect(page.locator('.prq-form .chip')).toContainText('React');
    await expectNoAiWord(page);

    await fillLead(page, 'neha@gmail.com');
    await page.click('.prq-submit');
    await expect(page.locator('.form-error')).toContainText(/company email|work email|personal/i);

    await page.fill('#prq-email', 'neha@acmefin.com');
    await page.click('.prq-submit');
    await expect(page.locator('.prq-done h2')).toContainText(/developers? match/);
    const cards = page.locator('.prq-done .fd-card');
    await expect(cards.first()).toBeVisible();
    // The card never names the employing company.
    const cardText = await cards.first().innerText();
    for (const company of ['Nimbus Softworks', 'Kestrel Digital', 'Codevista', 'Webkraft', 'Impetus']) expect(cardText).not.toContain(company);
    await expect(page.locator('.prq-done')).toContainText('neha@acmefin.com');
    await expectNoAiWord(page);

    // The private matches page from the email link.
    await page.click('text=Open my matches page');
    await expect(page).toHaveURL(/\/post-requirement\/matches\//);
    await expect(page.locator('h1')).toContainText(/match/);
    await expect(page.locator('.prq-summary')).toContainText('Pune');
    await expect(page.locator('.prq-alert-box')).toContainText('Email alerts are on');
    await expect(page.locator('.fd-card').first()).toBeVisible();
    await expectNoAiWord(page);
  });

  test('the admin sees the lead and can mark it contacted', async ({ page }) => {
    await login(page, 'admin', '/admin/leads');
    await page.goto(`${ADMIN}/admin/leads`);
    const row = page.locator('tr[data-lead="neha@acmefin.com"]').first();
    await expect(row).toContainText('Acme Fin');
    await expect(row).toContainText('React');
    await expect(row).toContainText('Pune');
    await row.getByRole('button', { name: 'Mark contacted' }).click();
    await expect(row.locator('.badge').filter({ hasText: /^contacted$/ })).toBeVisible();
    await expect(page.locator('nav, aside').getByText('Requirement leads').first()).toBeVisible();
  });

  test('a broken stop-emails link says so', async ({ page }) => {
    await page.goto('/post-requirement/alerts?k=lead&id=00000000-0000-0000-0000-000000000000&s=bad');
    await page.click('text=Turn off emails');
    await expect(page.locator('.form-error')).toContainText('not valid');
  });

  test('a signed-in client goes to the full requirement form', async ({ page }) => {
    await login(page, 'client');
    await page.goto('/post-requirement?skill=React');
    await expect(page).toHaveURL(/\/client\/requirements\/new\?skill=React/);
  });
});
