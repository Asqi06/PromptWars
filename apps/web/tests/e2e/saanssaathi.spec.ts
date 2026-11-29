import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('SaansSaathi E2E + WCAG 2.2 AA Accessibility Gate', () => {
  test('Landing Page -> Live Air Check -> Dashboard -> Interactive Checklist -> Hindi & Urdu RTL', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(/Live Outdoor PM2\.5/i)).toBeVisible({ timeout: 15_000 });

    // Navigate from Landing Page CTA into the Family Dashboard
    await page.getByRole('link', { name: /Open My Family Dashboard/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: /Breath Budget/i })).toBeVisible();
    await expect(page.getByText(/Aryan/i).first()).toBeVisible({ timeout: 15_000 });

    // Switch language to Hindi
    await page.getByLabel('Language').selectOption('hi');
    await expect(page.getByRole('heading', { name: /साँस बजट/i })).toBeVisible();

    // Switch to Urdu and confirm RTL layout attribute
    await page.getByLabel('Language').selectOption('ur');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

    // Switch back to English
    await page.getByLabel('Language').selectOption('en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  });

  test('Room Doctor live curve + data table toggle and Emergency Hindi red-flag check', async ({
    page,
  }) => {
    await page.goto('/room-doctor');
    await expect(page.getByRole('heading', { name: /Room Doctor/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /DIY Corsi-Rosenthal Box/i })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole('button', { name: /Show Data Table/i }).click();
    await expect(page.getByRole('table')).toBeVisible();

    await page.goto('/emergency');
    await page.getByLabel(/Or describe symptoms/i).fill('seene mein dard aur saans phool rahi hai');
    await page.getByRole('button', { name: /Check Safety/i }).click();
    await expect(page.getByRole('alert').filter({ hasText: '108' })).toBeVisible();
  });

  const routes = [
    '/',
    '/dashboard',
    '/planner',
    '/room-doctor',
    '/swaps',
    '/emergency',
    '/circles',
    '/school',
  ];
  for (const route of routes) {
    test(`WCAG 2.2 AA axe-core scan has 0 critical/serious violations on ${route}`, async ({
      page,
    }) => {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();

      const blockers = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      );
      expect(blockers, JSON.stringify(blockers, null, 2)).toEqual([]);
    });
  }
});
