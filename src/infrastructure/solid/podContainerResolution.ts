import {createContainerAt, getSolidDataset} from "@inrupt/solid-client";
import type {Collection} from "../shared/resource-identity.ts";
import {POD_CONTAINER_PATH} from "./podContainerPath.ts";

const COLLECTIONS: Collection[] = ["cellars", "bottles", "products", "orders"];

/**
 * Resolve (and provision if missing) the Kellermeister container base under the
 * user's storage, plus its per-collection subcontainers. Returns the base URL
 * (e.g. `https://alice.pod/private/kellermeister/v1/`).
 *
 * Once the subcontainers are provisioned, `ensureWellKnownCellars` (if given) is
 * invoked to re-verify that the two well-known cellars (cellarwork, altglass)
 * exist — a safety net for local stores predating automatic startup creation.
 * The callback keeps this Solid-layer function decoupled from the repository.
 */
export async function resolveKellermeisterContainer(
    storageRoot: string,
    authenticatedFetch: typeof fetch,
    ensureWellKnownCellars?: () => Promise<void>,
): Promise<string> {
    const base = `${ensureTrailingSlash(storageRoot)}${POD_CONTAINER_PATH}`;
    await ensureContainer(base, authenticatedFetch);
    for (const collection of COLLECTIONS) {
        await ensureContainer(`${base}${collection}/`, authenticatedFetch);
    }
    if (ensureWellKnownCellars) {
        await ensureWellKnownCellars();
    }
    return base;
}

/** Whether the session may use the Kellermeister container under a storage root. */
export type KellermeisterAccess = "ok" | "denied";

/**
 * Check, without writing anything, whether the authenticated session is refused
 * access to the Kellermeister container under `storageRoot` — e.g. when it is
 * authenticated as a different WebID than the one whose Pod is used.
 *
 * Reads the container; if it does not exist yet (404), reads the private space
 * that would hold it instead. 401/403 on either means "denied"; anything else
 * counts as accessible — a later refusal to write surfaces when provisioning or
 * syncing. Network errors propagate.
 */
export async function probeKellermeisterAccess(
    storageRoot: string,
    authenticatedFetch: typeof fetch,
): Promise<KellermeisterAccess> {
    const root = ensureTrailingSlash(storageRoot);
    const read = (url: string) => authenticatedFetch(url, {method: "GET", headers: {Accept: "text/turtle"}});
    const isDenied = (status: number) => status === 401 || status === 403;

    const container = await read(`${root}${POD_CONTAINER_PATH}`);
    if (isDenied(container.status)) {
        return "denied";
    }
    if (container.status !== 404) {
        return "ok";
    }
    const privateSpace = `${root}${POD_CONTAINER_PATH.split("/")[0]}/`;
    return isDenied((await read(privateSpace)).status) ? "denied" : "ok";
}

async function ensureContainer(url: string, authenticatedFetch: typeof fetch): Promise<void> {
    try {
        await getSolidDataset(url, {fetch: authenticatedFetch});
    } catch {
        await createContainerAt(url, {fetch: authenticatedFetch});
    }
}

function ensureTrailingSlash(url: string): string {
    return url.endsWith("/") ? url : `${url}/`;
}
