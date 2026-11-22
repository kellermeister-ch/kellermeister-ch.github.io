import { test, expect, type Page } from '@playwright/test';
import { POD_ORIGIN } from '../helpers/pod';
import { TEST_WEBID, completePodLogin } from '../helpers/login';

/**
 * A WebID may list several `solid:oidcIssuer`s; the app then asks which one to
 * log in with. The e2e test WebID lists only the Pod's own issuer, so the
 * browser's copy of the profile is rewritten to add a second (fake) issuer.
 * The identity provider fetches the profile server-side and is unaffected.
 */
const FAKE_ISSUER = 'https://idp.invalid/';
const podHost = POD_ORIGIN.replace(/^https?:\/\//, '');

async function addSecondIssuer(page: Page) {
  await page.route('**/profile/card*', async (route) => {
    const response = await route.fetch();
    const turtle = await response.text();
    await route.fulfill({
      response,
      body: `${turtle}\n<${TEST_WEBID}> <http://www.w3.org/ns/solid/terms#oidcIssuer> <${FAKE_ISSUER}> .\n`,
    });
  });
}

/** Open the WebID dialog via Sync (logged out) and confirm the test WebID. */
async function enterWebId(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Sync/i }).click();
  const webIdInput = page.locator('.dialog-input');
  await expect(webIdInput).toBeVisible();
  await webIdInput.fill(TEST_WEBID);
  await page.getByRole('button', { name: /^OK$/ }).click();
}

test.describe('OIDC issuer choice', () => {
  test('cancelling the issuer choice starts no login', async ({ page }) => {
    await addSecondIssuer(page);
    await enterWebId(page);

    const dialog = page.getByRole('dialog', { name: 'Anmeldedienst wählen' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.dialog-btn-choice')).toHaveCount(2);
    await expect(dialog.getByRole('button', { name: podHost })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'idp.invalid' })).toBeVisible();

    await dialog.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(dialog).toHaveCount(0);
    // No identity-switch question, no redirect: still on the app, logged out.
    await expect(page.getByRole('dialog', { name: 'Andere WebID' })).toHaveCount(0);
    await page.waitForTimeout(1_000);
    expect(page.url()).not.toContain(podHost);
    await expect(page.getByRole('button', { name: /Sync - Nur lokal/i })).toBeVisible();
  });

  test('logs in with the chosen issuer', async ({ page }) => {
    const email = process.env.E2E_EMAIL;
    const password = process.env.E2E_PASSWORD;
    test.skip(!email || !password, 'E2E_EMAIL / E2E_PASSWORD not set');

    await addSecondIssuer(page);
    await enterWebId(page);

    const dialog = page.getByRole('dialog', { name: 'Anmeldedienst wählen' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: podHost }).click();

    // The Pod's issuer — not the fake one — handles the login.
    await page.waitForURL((url) => url.href.includes(podHost), { timeout: 30_000 });
    await completePodLogin(page, email!, password!);
    await page.waitForURL((url) => !url.href.includes(podHost), { timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'Hütte' })).toBeVisible({ timeout: 150_000 });
  });
});
