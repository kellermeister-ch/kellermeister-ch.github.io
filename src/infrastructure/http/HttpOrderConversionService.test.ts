import {describe, it, expect, vi, afterEach} from "vitest";
import {HttpOrderConversionService} from "./HttpOrderConversionService.ts";
import type {OrderConversionSettings} from "../../application/ports/OrderConversionSettings.ts";

const ENDPOINT = "https://convert.example/orders";

/** In-memory settings; mirrors the trimming/clearing of the real implementation. */
class FakeSettings implements OrderConversionSettings {
    private key: string | null = null;
    getApiKey() { return this.key; }
    setApiKey(key: string | null) { this.key = key?.trim() || null; }
}

const front = () => new Blob([new Uint8Array([1, 2, 3])]);
const back = () => new Blob([new Uint8Array([4, 5, 6])]);

afterEach(() => {
    vi.restoreAllMocks();
});

describe("HttpOrderConversionService", () => {

    it("is unavailable (with a reason) when the endpoint is not configured", () => {
        const service = new HttpOrderConversionService(undefined);
        const availability = service.availability();
        expect(availability.available).toBe(false);
        expect(availability.available ? "" : availability.reason).toMatch(/konfiguriert/i);
    });

    it("rejects convert when the endpoint is not configured (no request made)", async () => {
        const fetchSpy = vi.spyOn(globalThis, "fetch");
        const service = new HttpOrderConversionService(undefined);

        await expect(service.convert(new Blob([new Uint8Array([1])]), new Blob([new Uint8Array([2])]))).rejects.toThrow();
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("POSTs both images as base64 under front/back and returns the Turtle body", async () => {
        const turtle = "@prefix schema: <https://schema.org/> . <#o> a schema:Order .";
        const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(turtle, {status: 200}));
        const service = new HttpOrderConversionService(ENDPOINT);

        const result = await service.convert(
            new Blob([new Uint8Array([1, 2, 3])]),
            new Blob([new Uint8Array([4, 5, 6])]),
        );

        expect(result).toBe(turtle);
        expect(fetchSpy).toHaveBeenCalledTimes(1);
        const [url, init] = fetchSpy.mock.calls[0];
        expect(url).toBe(ENDPOINT);
        expect(init?.method).toBe("POST");
        expect(new Headers(init?.headers).get("Content-Type")).toBe("application/json");
        const body = JSON.parse(init?.body as string);
        expect(body).toEqual({front: "AQID", back: "BAUG"});
    });

    it("includes place/price/priceCurrency/quantity in the body when given, and omits blanks", async () => {
        const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("ttl", {status: 200}));
        const service = new HttpOrderConversionService(ENDPOINT);

        await service.convert(
            new Blob([new Uint8Array([1, 2, 3])]),
            new Blob([new Uint8Array([4, 5, 6])]),
            {place: "Vinothek Luzern", price: 42, priceCurrency: "CHF", quantity: 6},
        );

        const body = JSON.parse(fetchSpy.mock.calls[0][1]?.body as string);
        expect(body).toEqual({front: "AQID", back: "BAUG", place: "Vinothek Luzern", price: 42, priceCurrency: "CHF", quantity: 6});
    });

    it("omits details that are absent (price undefined, blank unit)", async () => {
        const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("ttl", {status: 200}));
        const service = new HttpOrderConversionService(ENDPOINT);

        await service.convert(
            new Blob([new Uint8Array([1, 2, 3])]),
            new Blob([new Uint8Array([4, 5, 6])]),
            {place: "Vinothek Luzern", priceCurrency: ""},
        );

        const body = JSON.parse(fetchSpy.mock.calls[0][1]?.body as string);
        expect(body).toEqual({front: "AQID", back: "BAUG", place: "Vinothek Luzern"}); // no price / priceCurrency
    });

    it("rejects with the status when the service responds non-2xx", async () => {
        vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("nope", {status: 502, statusText: "Bad Gateway"}));
        const service = new HttpOrderConversionService(ENDPOINT);

        await expect(service.convert(new Blob([new Uint8Array([1])]), new Blob([new Uint8Array([2])]))).rejects.toThrow(/502/);
    });

    it("rejects when the request fails at the transport level", async () => {
        vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network down"));
        const service = new HttpOrderConversionService(ENDPOINT);

        await expect(service.convert(new Blob([new Uint8Array([1])]), new Blob([new Uint8Array([2])]))).rejects.toThrow("network down");
    });

    describe("API key header", () => {

        function sentHeaders(fetchSpy: {mock: {calls: unknown[][]}}, call: number): Headers {
            return new Headers((fetchSpy.mock.calls[call][1] as RequestInit | undefined)?.headers);
        }

        it("sends the configured key as X-API-Key and leaves the body unchanged", async () => {
            const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("ttl", {status: 200}));
            const settings = new FakeSettings();
            settings.setApiKey("abc123");

            await new HttpOrderConversionService(ENDPOINT, settings).convert(front(), back());

            const headers = sentHeaders(fetchSpy, 0);
            expect(headers.get("X-API-Key")).toBe("abc123");
            expect(headers.get("Content-Type")).toBe("application/json");
            expect(JSON.parse(fetchSpy.mock.calls[0][1]?.body as string)).toEqual({front: "AQID", back: "BAUG"});
        });

        it("sends no X-API-Key header when no key is configured", async () => {
            const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("ttl", {status: 200}));

            await new HttpOrderConversionService(ENDPOINT, new FakeSettings()).convert(front(), back());
            await new HttpOrderConversionService(ENDPOINT).convert(front(), back());

            expect(sentHeaders(fetchSpy, 0).has("X-API-Key")).toBe(false);
            expect(sentHeaders(fetchSpy, 1).has("X-API-Key")).toBe(false);
        });

        it("reads the key per request: a changed key applies, a cleared key is no longer sent", async () => {
            const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("ttl", {status: 200}));
            const settings = new FakeSettings();
            const service = new HttpOrderConversionService(ENDPOINT, settings);

            settings.setApiKey("first");
            await service.convert(front(), back());
            settings.setApiKey("second");
            await service.convert(front(), back());
            settings.setApiKey("");
            await service.convert(front(), back());

            expect(sentHeaders(fetchSpy, 0).get("X-API-Key")).toBe("first");
            expect(sentHeaders(fetchSpy, 1).get("X-API-Key")).toBe("second");
            expect(sentHeaders(fetchSpy, 2).has("X-API-Key")).toBe(false);
        });

        it("rejects with the status when the key is refused (401)", async () => {
            vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", {status: 401, statusText: "Unauthorized"}));
            const settings = new FakeSettings();
            settings.setApiKey("wrong");

            await expect(new HttpOrderConversionService(ENDPOINT, settings).convert(front(), back())).rejects.toThrow(/401/);
        });
    });
});
