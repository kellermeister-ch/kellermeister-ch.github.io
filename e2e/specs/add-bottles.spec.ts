import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/auth';

/**
 * The rating dialog on the cellar page is titled with the product name and
 * offers "+" to add bottles of that product to the cellar (notes/ui/add-bottles.png).
 */
const PRODUCT = 'Alois Lageder Chardonnay 2020';

const subtitleCount = async (page: Page): Promise<number> => {
  const text = (await page.locator('kellermeister-header span[slot="subtitle"]').textContent()) ?? '';
  return Number(text.trim().split(/\s+/)[0]);
};

const row = (page: Page) =>
  page.locator('li').filter({ has: page.locator('bottle-component .product-name', { hasText: PRODUCT }) }).first();

async function openHuette(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Hütte' }).click();
  await page.waitForURL(/\/cellar\//);
  await expect(row(page).locator('.bottle-button')).toBeVisible({ timeout: 30_000 });
}

test.describe('Add bottles from the rating dialog', () => {
  test('title/subtitle, the pencil opens the count dialog, and "Aktualisieren" adds bottles', async ({
    authedPage: page,
  }) => {
    await openHuette(page);
    const before = Number(await row(page).locator('.bottle-button').textContent());
    const headerBefore = await subtitleCount(page);
    console.log('before:', before, '| header:', headerBefore);

    // Rating dialog: product name as title, "Bewertung" as subtitle, below it.
    await row(page).locator('.bottle-button').click();
    const title = page.locator('.rating-product');
    const subtitle = page.locator('.rating-title');
    await expect(title).toHaveText(PRODUCT);
    await expect(subtitle).toHaveText('Bewertung');
    expect((await title.boundingBox())!.y).toBeLessThan((await subtitle.boundingBox())!.y);

    // The pencil replaces the rating dialog with the count dialog, prefilled with the row count.
    await page.getByRole('button', { name: 'Anzahl bearbeiten' }).click();
    await expect(page.locator('.rating-button')).toHaveCount(0);
    await expect(page.locator('.count-container .rating-product')).toHaveText(PRODUCT);
    const input = page.getByLabel('Anzahl Flaschen');
    await expect(input).toHaveValue(String(before));

    // Same value or no whole number >= 0 → "Aktualisieren" disabled; a lower value is allowed.
    const update = page.getByRole('button', { name: 'Aktualisieren' });
    await expect(update).toBeDisabled();
    for (const invalid of ['-1', '1.5', '']) {
      await input.fill(invalid);
      await expect(update).toBeDisabled();
    }
    await input.fill(String(before - 1));
    await expect(update).toBeEnabled();

    // "Abbrechen" closes both dialogs, back to the cellar, without adding anything.
    await input.fill(String(before + 5));
    await page.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.locator('.rating-overlay')).toHaveCount(0);
    await expect(row(page).locator('.bottle-button')).toHaveText(String(before));

    // Increase by 2 and accept.
    await row(page).locator('.bottle-button').click();
    await page.getByRole('button', { name: 'Anzahl bearbeiten' }).click();
    await input.fill(String(before + 2));
    await expect(update).toBeEnabled();
    await update.click();

    await expect(page.locator('.count-container')).toHaveCount(0);
    await expect(row(page).locator('.bottle-button')).toHaveText(String(before + 2));
    await expect.poll(() => subtitleCount(page)).toBe(headerBefore + 2);

    // Persisted: survives a full reload.
    await page.waitForTimeout(800);
    await page.reload();
    await openHuette(page);
    await expect(row(page).locator('.bottle-button')).toHaveText(String(before + 2));
  });

  test('lowering the count deletes bottles (not to Altglass); 0 removes the row', async ({
    authedPage: page,
  }) => {
    // Other specs share this run's Pod and rely on these rows — leave them alone.
    const RESERVED = [/Lageder/, /Aagne/, /Pape Cl/];

    await page.getByRole('button', { name: 'Altglass' }).click();
    await page.waitForURL(/\/cellar\//);
    await expect(page.locator('cellar-page .spinner')).toHaveCount(0, { timeout: 30_000 });
    await expect(page.locator('kellermeister-header span[slot="subtitle"]')).toHaveText(/\d/);
    const altglassBefore = await subtitleCount(page);
    await page.getByRole('button', { name: 'Übersicht' }).click();
    await openHuette(page);

    // Pick the unreserved row with the most bottles.
    const rows = page.locator('li').filter({ has: page.locator('bottle-component .bottle-button') });
    const candidates: { name: string; count: number }[] = [];
    for (const li of await rows.all()) {
      const name = ((await li.locator('bottle-component .product-name').first().textContent()) ?? '').trim();
      const count = Number(await li.locator('.bottle-button').first().textContent());
      if (name && !RESERVED.some(re => re.test(name))) candidates.push({ name, count });
    }
    candidates.sort((a, b) => b.count - a.count);
    const target = candidates[0];
    expect(target, 'an unreserved row in Hütte').toBeDefined();
    console.log('lowering:', target);
    const targetRow = () =>
      page.locator('li').filter({ has: page.getByText(target.name, { exact: true }) }).first();
    const headerBefore = await subtitleCount(page);
    const input = page.getByLabel('Anzahl Flaschen');
    const update = page.getByRole('button', { name: 'Aktualisieren' });

    // Lower by one (when there is more than one bottle).
    let expected = target.count;
    if (target.count >= 2) {
      await targetRow().locator('.bottle-button').click();
      await page.getByRole('button', { name: 'Anzahl bearbeiten' }).click();
      await input.fill(String(target.count - 1));
      await update.click();
      expected = target.count - 1;
      await expect(targetRow().locator('.bottle-button')).toHaveText(String(expected));
      await expect.poll(() => subtitleCount(page)).toBe(headerBefore - 1);
    }

    // Lower to 0 → the row disappears.
    await targetRow().locator('.bottle-button').click();
    await page.getByRole('button', { name: 'Anzahl bearbeiten' }).click();
    await input.fill('0');
    await update.click();
    await expect(page.locator('.count-container')).toHaveCount(0);
    await expect(page.getByText(target.name, { exact: true })).toHaveCount(0);
    await expect.poll(() => subtitleCount(page)).toBe(headerBefore - target.count);

    // Persisted: still gone after a full reload.
    await page.waitForTimeout(800);
    await page.reload();
    await openHuette(page);
    await expect(page.getByText(target.name, { exact: true })).toHaveCount(0);

    // Deleted, not disposed: the Altglass count is unchanged.
    await page.getByRole('button', { name: 'Übersicht' }).click();
    await page.getByRole('button', { name: 'Altglass' }).click();
    await page.waitForURL(/\/cellar\//);
    await expect.poll(() => subtitleCount(page)).toBe(altglassBefore);
  });
});
