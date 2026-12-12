import type { Locator } from '@playwright/test';
import { test, expect } from '../fixtures/auth';

/**
 * iOS Safari auto-zooms when a form control with a computed font-size below
 * 16px receives focus, and does not zoom back out — which pushes the fixed
 * footer toolbar out of the viewport (openspec: mobile-viewport-stability).
 * Desktop browsers don't reproduce the zoom, so guard the trigger instead.
 */
const fontSizePx = async (input: Locator): Promise<number> =>
  input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

test.describe('Search inputs do not trigger iOS focus zoom', () => {
  test('search page and cellar page search inputs are >= 16px', async ({ authedPage: page }) => {
    // Search page: the overlay opens (and focuses its input) on entry.
    await page.getByRole('button', { name: 'Suche' }).click();
    await page.waitForURL(/\/search/);
    const searchInput = page.locator('search-page .search-input');
    await expect(searchInput).toBeVisible();
    expect(await fontSizePx(searchInput)).toBeGreaterThanOrEqual(16);

    // Cellar page: the overlay opens via the header search button.
    await page.goBack();
    await page.getByRole('button', { name: 'Hütte' }).click();
    await page.waitForURL(/\/cellar\//);
    await page.locator('kellermeister-header kellermeister-button[icon="search"]').click();
    const cellarInput = page.locator('cellar-page .search-input');
    await expect(cellarInput).toBeVisible();
    expect(await fontSizePx(cellarInput)).toBeGreaterThanOrEqual(16);
  });
});
