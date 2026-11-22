import { test, expect, type Page } from '@playwright/test';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { TEST_WEBID, completePodLogin } from '../helpers/login';
import { createAccount, podCollectionDir, POD_ORIGIN, type PodAccount } from '../helpers/pod';

/**
 * The WebID typed at login decides whose Pod is used, even when the identity
 * provider authenticates a different WebID (change `data-webid-storage`).
 *
 * The user types the seeded WebID A (`edwin`) but logs in at the Pod with the
 * credentials of a fresh second account B. The app must ask before going on,
 * refuse when B has no access to A's Kellermeister container, and use A's Pod
 * when it has.
 */
const podHost = POD_ORIGIN.replace(/^https?:\/\//, '');

/** ACR of A's `private/kellermeister/v1/` container in the throwaway Pod copy. */
function kellermeisterAcrPath(): string {
  return join(dirname(podCollectionDir('edwin', 'cellars')), '.acr');
}

/** Grant `webId` (and the owner) full access to A's Kellermeister container and everything below it. */
function grantKellermeisterAccess(webId: string): void {
  const owner = TEST_WEBID;
  writeFileSync(
    kellermeisterAcrPath(),
    `@prefix acl: <http://www.w3.org/ns/auth/acl#>.
@prefix acp: <http://www.w3.org/ns/solid/acp#>.
<#kellermeister>
    a acp:AccessControlResource;
    acp:resource <./>;
    acp:accessControl <#access>;
    acp:memberAccessControl <#access>.
<#access>
    a acp:AccessControl;
    acp:apply [
        a acp:Policy;
        acp:allow acl:Read, acl:Write, acl:Append, acl:Control;
        acp:anyOf [ a acp:Matcher; acp:agent <${owner}>, <${webId}> ]
    ].
`,
  );
}

/** Whether any document in a Pod's Kellermeister collection on disk mentions `text`. */
function podCollectionMentions(podName: string, collection: string, text: string): boolean {
  const dir = podCollectionDir(podName, collection);
  return existsSync(dir) && readdirSync(dir)
    .filter((file) => !file.startsWith('.'))
    .some((file) => readFileSync(join(dir, file), 'utf8').includes(text));
}

/** Type A's WebID, then authenticate at the Pod as `account` (B). Returns once back in the app. */
async function loginAsOtherAccount(page: Page, account: PodAccount): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: /Sync/i }).click();
  const webIdInput = page.locator('.dialog-input');
  await expect(webIdInput).toBeVisible();
  await webIdInput.fill(TEST_WEBID);
  await page.getByRole('button', { name: /^OK$/ }).click();
  await page.waitForURL((url) => url.href.includes(podHost), { timeout: 30_000 });
  await completePodLogin(page, account.email, account.password);
  await page.waitForURL((url) => !url.href.includes(podHost), { timeout: 30_000 });
}

/** Collect the messages of `alert()`s (Playwright would dismiss them silently). */
function collectAlerts(page: Page): string[] {
  const messages: string[] = [];
  page.on('dialog', async (dialog) => {
    messages.push(dialog.message());
    await dialog.dismiss();
  });
  return messages;
}

test.describe('Data WebID vs login WebID', () => {
  test.describe.configure({ mode: 'serial' });
  let other: PodAccount;

  test.beforeAll(async () => {
    other = await createAccount(`other-${Date.now()}`);
  });

  test.afterAll(() => {
    if (existsSync(kellermeisterAcrPath())) {
      rmSync(kellermeisterAcrPath());
    }
  });

  test('declining the other login logs out and changes nothing', async ({ page }) => {
    await loginAsOtherAccount(page, other);

    const dialog = page.getByRole('dialog', { name: 'Andere Anmeldung' });
    await expect(dialog).toBeVisible({ timeout: 30_000 });
    await expect(dialog).toContainText(other.webId);
    await expect(dialog).toContainText(TEST_WEBID);

    await dialog.getByRole('button', { name: 'Abmelden' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Sync - Nur lokal/i })).toBeVisible({ timeout: 30_000 });
    // Nothing of A's Pod was loaded.
    await expect(page.getByRole('button', { name: 'Hütte' })).toHaveCount(0);
  });

  test('confirming without access to A\'s Pod reports it and logs out', async ({ page }) => {
    const alerts = collectAlerts(page);
    await loginAsOtherAccount(page, other);

    const dialog = page.getByRole('dialog', { name: 'Andere Anmeldung' });
    await expect(dialog).toBeVisible({ timeout: 30_000 });
    await dialog.getByRole('button', { name: 'Daten verwenden' }).click();

    await expect.poll(() => alerts.join('\n'), { timeout: 30_000 }).toContain('hat keinen Zugriff');
    expect(alerts.join('\n')).toContain(other.webId);
    await expect(page.getByRole('button', { name: /Sync - Nur lokal/i })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'Hütte' })).toHaveCount(0);
  });

  test('confirming with access uses A\'s Pod while logged in as B', async ({ page }) => {
    test.setTimeout(300_000);
    grantKellermeisterAccess(other.webId);
    await loginAsOtherAccount(page, other);

    const dialog = page.getByRole('dialog', { name: 'Andere Anmeldung' });
    await expect(dialog).toBeVisible({ timeout: 30_000 });
    await dialog.getByRole('button', { name: 'Daten verwenden' }).click();

    // The sync requested by pressing Sync pulls A's cellars.
    await expect(page.getByRole('button', { name: 'Hütte' })).toBeVisible({ timeout: 150_000 });
    await expect(page.locator('sync-progress-dialog .overlay')).toHaveCount(0, { timeout: 10_000 });

    // The profile page shows whose data is used and who is logged in.
    await page.getByRole('button', { name: 'Kellerprofil', exact: true }).click();
    await page.waitForURL(/\/profile/);
    const solidCard = page.locator('.section-header', { hasText: 'Solid Profil' }).locator('+ .card');
    const row = (label: string) => solidCard.locator('.group', { has: page.locator('label', { hasText: label }) }).locator('.value');
    await expect(row('WebID')).toHaveText(TEST_WEBID);
    await expect(row('Angemeldet als')).toHaveText(other.webId);

    // A cellar created now is pushed to A's Pod by the next sync — not to B's.
    const cellarName = `Keller von B ${Date.now()}`;
    page.once('dialog', (dialog) => dialog.accept(cellarName));
    await page.getByRole('button', { name: 'neuer Keller' }).click();
    await expect(page.getByText(cellarName, { exact: true })).toBeVisible();
    // Watch which profile documents the sync reads: B's must not be one of them.
    const profileRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/profile/card')) profileRequests.push(request.url());
    });
    await page.goto('/');
    await page.getByRole('button', { name: /^Sync/ }).click();
    await expect.poll(() => podCollectionMentions('edwin', 'cellars', cellarName), { timeout: 60_000 }).toBe(true);
    expect(podCollectionMentions(other.name, 'cellars', cellarName)).toBe(false);
    expect(profileRequests.filter((url) => url.includes(`/${other.name}/`))).toEqual([]);
  });
});
