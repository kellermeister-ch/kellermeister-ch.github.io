import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../fixtures/auth';

/** The search overlay explains the special query syntax below its input (openspec: product-text-filter). */
const HINT = '"bis 2026" für Trinkfenster, "top 3" für Rating, "20-30" für Preis';
const SHOTS = process.env.E2E_SHOTS_DIR;

async function expectHintBelow(page: Page, input: Locator, hint: Locator, shot: string): Promise<void> {
  await expect(hint).toBeVisible();
  await expect(hint).toHaveText(HINT);
  expect((await hint.boundingBox())!.y).toBeGreaterThan((await input.boundingBox())!.y);
  await expect(input).toHaveAttribute('aria-description', HINT);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${shot}.png` });

  // Stays visible while typing.
  await input.fill('top 3');
  await expect(hint).toBeVisible();
}

test.describe('Search syntax hint', () => {
  test('is shown below the search input on the search page and in a cellar', async ({ authedPage: page }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    await page.getByRole('button', { name: 'Suche' }).click();
    await page.waitForURL(/\/search/);
    await expectHintBelow(
      page,
      page.locator('search-page .search-input'),
      page.locator('search-page search-syntax-hint'),
      'hint-search-page',
    );

    await page.goBack();
    await page.getByRole('button', { name: 'Hütte' }).click();
    await page.waitForURL(/\/cellar\//);
    await page.locator('kellermeister-header kellermeister-button[icon="search"]').click();
    await expectHintBelow(
      page,
      page.locator('cellar-page .search-input'),
      page.locator('cellar-page search-syntax-hint'),
      'hint-cellar-page',
    );
  });
});
