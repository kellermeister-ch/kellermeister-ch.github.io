import type {OrderConversionSettings} from "../../application/ports/OrderConversionSettings.ts";

const STORAGE_KEY = "km.orderConversionApiKey";

/**
 * {@link OrderConversionSettings} backed by `localStorage`.
 *
 * `localStorage` (rather than the identity-scoped IndexedDB store) so the key
 * survives logout, login and identity switches on the same device. Missing or
 * throwing storage (private mode, blocked site data) degrades to "no key".
 */
export class LocalStorageOrderConversionSettings implements OrderConversionSettings {

    constructor(private readonly storage: Storage | undefined = defaultStorage()) {
    }

    getApiKey(): string | null {
        try {
            const value = this.storage?.getItem(STORAGE_KEY)?.trim();
            return value ? value : null;
        } catch {
            return null;
        }
    }

    setApiKey(key: string | null): void {
        const value = key?.trim();
        try {
            if (value) {
                this.storage?.setItem(STORAGE_KEY, value);
            } else {
                this.storage?.removeItem(STORAGE_KEY);
            }
        } catch {
            // Storage unavailable: nothing to persist to.
        }
    }
}

function defaultStorage(): Storage | undefined {
    try {
        return typeof localStorage !== "undefined" ? localStorage : undefined;
    } catch {
        return undefined;
    }
}
