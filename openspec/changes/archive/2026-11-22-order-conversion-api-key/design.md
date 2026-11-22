# Design

## Context

`HttpOrderConversionService` is constructed once in `CDI` with the build-time endpoint (`VITE_ORDER_CONVERSION_URL`) and sends `Content-Type: application/json` only. `MockOrderConversionService` replaces it when the endpoint is `MOCKED`. The profile page (`profile-page.ts`) is a Lit component that reads services from `CDI`; the app already uses `localStorage` for small device-local values (`km.podContainerBase` in `PodContainerRegistry`, WebID history on the landing page). See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- Send an optional, user-configured key as `X-API-Key` on every conversion request.
- Keep the UI and the HTTP service off `localStorage` directly, behind a small port, so both are unit-testable.

**Non-Goals:**
- Server-side validation of keys, key issuance, or rotation.
- Syncing the key across devices via the Pod.
- Validating the key in the app (e.g. a "test key" button). A wrong key surfaces as a failed conversion.

## Decisions

**1. Header name `X-API-Key`.** The de-facto convention for API-key auth and what most gateways (API Gateway, Kong, Cloudflare, FastAPI's `APIKeyHeader` examples) expect. Alternative: `Authorization: Bearer <key>` — rejected because it implies OAuth semantics and could be confused with the Solid session's own authorization. The name lives in one constant in `HttpOrderConversionService`, so changing it later is trivial.

**2. Device-local storage in `localStorage`, not the Pod.** The key is a credential for a third-party service; putting it into the Pod (even under `private/`) would replicate it to the Pod server and to every app with Pod access, and would tie it into the sync machinery. `localStorage` matches how other device-level settings are kept and survives logout (the IndexedDB local data store is identity-scoped and gets cleared/switched with the identity, which would be wrong for a device setting). Trade-off: the key has to be entered once per device. Storage key: `km.orderConversionApiKey`.

**3. A settings port read at request time.** New application port `OrderConversionSettings` with `getApiKey(): string | null` and `setApiKey(key: string | null): void`, implemented by `LocalStorageOrderConversionSettings` (in `src/infrastructure/local/`). `HttpOrderConversionService` receives the port via its constructor and calls `getApiKey()` inside `convert()`, so a key changed on the profile page applies to the next request without rebuilding the service. Alternative — pass the key string into the constructor — rejected because it would require re-creating the service in `CDI` on every change. `setApiKey` trims, and stores `null`/empty as removal. `CDI` creates one settings instance, passes it to the HTTP service, and exposes it via `getOrderConversionSettings()` for the profile page. `MockOrderConversionService` does not take it.

**4. Profile page row.** An "API-Schlüssel" `group` row in the "Kellermeister" section, below "Keller": an `<input type="password" autocomplete="off">` pre-filled from `getApiKey()`, saved on `change` (blur or Enter). No separate save button — consistent with the inline-edit feel elsewhere, and `change` only fires on confirmation, not per keystroke. `type="password"` gives masking and keeps browsers from offering it as autocomplete text; `autocomplete="off"` (plus a non-login `name`) discourages password managers from treating it as a site login. A small show/hide toggle is not part of this change.

**5. OpenAPI.** Add a `components.securitySchemes.apiKey` (`type: apiKey, in: header, name: X-API-Key`) and an optional `security` entry (`[{}, {apiKey: []}]`) on the operation, plus a `401`/`403` response, so the contract states the header is optional for the client and may be required by a deployment.

## Risks / Trade-offs

- [Key readable by any script on the origin (XSS) since it sits in `localStorage`] → Same exposure as any browser-held credential; the app has no third-party scripts at runtime. Accepted; the key should be scoped/revocable on the service side.
- [Cross-origin service rejects the preflight because `X-API-Key` isn't in `Access-Control-Allow-Headers`] → Documented in the OpenAPI description and the proposal's Impact; this is a service deployment step.
- [Password manager offers to save the key as the site password] → `autocomplete="off"` and a distinct `name`; accepted residual annoyance.
- [User forgets the key is device-local and wonders why another device fails] → The failure shows the HTTP status (401/403), which points at the key.

## Migration Plan

No data migration. Without a configured key, requests are byte-for-byte as today, so deploying the app before the service starts requiring a key is safe. Rollout: deploy app → users enter key → enable key enforcement on the service (with `X-API-Key` allowed in CORS). Rollback: revert the app; the stored `localStorage` entry is simply ignored.
