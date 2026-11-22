import {describe, it, expect} from "vitest";
import {LocalStorageOrderConversionSettings} from "./LocalStorageOrderConversionSettings.ts";

/** Minimal in-memory Storage so the test does not depend on the environment's localStorage. */
class MemoryStorage implements Storage {
    private readonly map = new Map<string, string>();
    get length() { return this.map.size; }
    clear() { this.map.clear(); }
    getItem(key: string) { return this.map.get(key) ?? null; }
    key(index: number) { return [...this.map.keys()][index] ?? null; }
    removeItem(key: string) { this.map.delete(key); }
    setItem(key: string, value: string) { this.map.set(key, value); }
}

describe("LocalStorageOrderConversionSettings", () => {

    it("has no key initially", () => {
        expect(new LocalStorageOrderConversionSettings(new MemoryStorage()).getApiKey()).toBeNull();
    });

    it("stores and returns a key", () => {
        const settings = new LocalStorageOrderConversionSettings(new MemoryStorage());
        settings.setApiKey("abc123");
        expect(settings.getApiKey()).toBe("abc123");
    });

    it("trims surrounding whitespace", () => {
        const settings = new LocalStorageOrderConversionSettings(new MemoryStorage());
        settings.setApiKey("  abc123 \n");
        expect(settings.getApiKey()).toBe("abc123");
    });

    it("removes the key when set to empty, blank, or null", () => {
        const storage = new MemoryStorage();
        const settings = new LocalStorageOrderConversionSettings(storage);
        for (const cleared of ["", "   ", null]) {
            settings.setApiKey("abc123");
            settings.setApiKey(cleared);
            expect(settings.getApiKey()).toBeNull();
            expect(storage.length).toBe(0);
        }
    });

    it("persists across instances sharing the same storage", () => {
        const storage = new MemoryStorage();
        new LocalStorageOrderConversionSettings(storage).setApiKey("abc123");
        expect(new LocalStorageOrderConversionSettings(storage).getApiKey()).toBe("abc123");
    });

    it("degrades to no key when storage throws", () => {
        const throwing = new MemoryStorage();
        throwing.getItem = () => { throw new Error("blocked"); };
        throwing.setItem = () => { throw new Error("blocked"); };
        const settings = new LocalStorageOrderConversionSettings(throwing);
        expect(() => settings.setApiKey("abc123")).not.toThrow();
        expect(settings.getApiKey()).toBeNull();
    });
});
