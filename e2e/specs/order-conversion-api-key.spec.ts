import { test, expect } from '../fixtures/auth';
import type { Page, Request } from '@playwright/test';

/**
 * The conversion-service API key is entered on the profile page, stored only on
 * the device, and sent as `X-API-Key` with each conversion request.
 *
 * Needs a real HTTP conversion endpoint configured (the dev default in `.env`);
 * with `VITE_ORDER_CONVERSION_URL=MOCKED` no request is made and the spec skips.
 * The route answers 401, so nothing is ingested and the Pod is not mutated —
 * which also covers "a refused key is reported as a failure".
 */
const STORAGE_KEY = 'km.orderConversionApiKey';
const IMAGE = Buffer.from([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x10]);

test.describe('Order conversion API key', () => {
  test.skip(
    process.env.VITE_ORDER_CONVERSION_URL === 'MOCKED',
    'the mocked conversion service makes no request',
  );

  test('is configured on the profile page and sent as X-API-Key', async ({ authedPage: page }) => {
    const requests: Request[] = [];
    await page.route('**/convert*', async (route) => {
      requests.push(route.request());
      await route.fulfill({ status: 401, contentType: 'application/json', body: '{"message":"no"}' });
    });
    page.on('filechooser', (chooser) =>
      chooser.setFiles({ name: 'label.jpg', mimeType: 'image/jpeg', buffer: IMAGE }),
    );

    const apiKeyInput = page.locator('input.api-key-input');
    const openProfile = async () => {
      await page.getByRole('button', { name: 'Kellerprofil', exact: true }).click();
      await page.waitForURL(/\/profile/);
      await expect(apiKeyInput).toBeVisible();
    };

    // --- Enter a key (with surrounding blanks, as when pasted). ---
    await openProfile();
    await expect(apiKeyInput).toHaveAttribute('type', 'password'); // masked
    await apiKeyInput.fill('  e2e-key-123 ');
    await apiKeyInput.press('Enter'); // fires `change` → saved
    await apiKeyInput.blur();
    await expect(apiKeyInput).toHaveValue('e2e-key-123'); // trimmed
    expect(await page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY)).toBe('e2e-key-123');

    // --- A conversion now carries the key. ---
    await convertOnce(page);
    await expect.poll(() => requests.length).toBe(1);
    expect(await requests[0].headerValue('x-api-key')).toBe('e2e-key-123');
    // The 401 surfaces as a failure.
    await expect(page.locator('.capture-banner.error')).toContainText('401');

    // --- Clear the key: the next conversion carries no header. ---
    await openProfile();
    await expect(apiKeyInput).toHaveValue('e2e-key-123'); // still set after re-render
    await apiKeyInput.fill('');
    await apiKeyInput.blur();
    expect(await page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY)).toBeNull();

    await convertOnce(page);
    await expect.poll(() => requests.length).toBe(2);
    expect(await requests[1].headerValue('x-api-key')).toBeNull();

    // --- The key survives a reload (device-local storage). ---
    await openProfile();
    await apiKeyInput.fill('persisted-key');
    await apiKeyInput.blur();
    await page.reload();
    expect(await page.evaluate((k) => localStorage.getItem(k), STORAGE_KEY)).toBe('persisted-key');

    // Leave the device clean for other specs.
    await page.evaluate((k) => localStorage.removeItem(k), STORAGE_KEY);
  });
});

/** Run the add flow via the file source and send it (details left at defaults). */
async function convertOnce(page: Page) {
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByRole('dialog', { name: 'Quelle wählen' })).toBeVisible();
  await page.getByRole('button', { name: 'Datei' }).click(); // front
  await page.getByRole('button', { name: 'Rückseite' }).click(); // back
  const details = page.getByRole('dialog', { name: 'Angaben' });
  await expect(details).toBeVisible();
  await page.getByRole('button', { name: 'Senden' }).click();
  await expect(details).toHaveCount(0);
}
