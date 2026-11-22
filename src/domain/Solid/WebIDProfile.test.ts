import {describe, it, expect} from "vitest";
import {WebIDProfile} from "./WebIDProfile.ts";

const issuers = (urls: string[]) => new WebIDProfile(urls, [], []).getIssuerUrls().map(u => u.href);

describe("WebIDProfile issuers", () => {

    it("keeps the profile order", () => {
        expect(issuers(["https://idp-b.example/", "https://idp-a.example/"]))
            .toEqual(["https://idp-b.example/", "https://idp-a.example/"]);
    });

    it("drops exact duplicates, keeping the first occurrence", () => {
        expect(issuers(["https://idp-a.example/", "https://idp-b.example/", "https://idp-a.example/"]))
            .toEqual(["https://idp-a.example/", "https://idp-b.example/"]);
    });

    it("treats an origin with and without trailing slash as one issuer", () => {
        expect(issuers(["https://idp.example", "https://idp.example/"])).toEqual(["https://idp.example/"]);
    });

    it("returns no issuers for empty or missing input", () => {
        expect(issuers([])).toEqual([]);
        expect(new WebIDProfile(undefined as unknown as string[], [], []).getIssuerUrls()).toEqual([]);
    });
});
