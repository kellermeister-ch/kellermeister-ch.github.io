# Proposal

## Why

The order conversion service that turns bottle photos into an order is reachable by anyone who knows its URL. To protect it (and the paid model calls behind it), the service needs to be able to require an API key — and Kellermeister must be able to send one. The key is per user/device and a secret, so it cannot be baked into the build like `VITE_ORDER_CONVERSION_URL`; the user has to be able to enter it in the app.

## What Changes

- The conversion request (`HttpOrderConversionService.convert`) sends an optional API key as the HTTP request header `X-API-Key`. When no key is configured the header is omitted and the request is unchanged from today.
- The profile page ("Kellerprofil") gets a row in its "Kellermeister" section where the user can enter, change, or clear the API key. The value is masked in the input.
- The key is stored locally on the device (browser `localStorage`), not in the Solid Pod, and survives reloads and logout/login.
- The mocked conversion service (`VITE_ORDER_CONVERSION_URL=MOCKED`) ignores the key.
- The OpenAPI description of the conversion service documents the optional `X-API-Key` header.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `photo-order-capture`: the conversion request carries the configured API key as an `X-API-Key` header, and omits it when none is configured.
- `profile-overview`: the profile page lets the user enter, change, and clear the conversion-service API key, stored locally on the device.

## Impact

- `src/application/ports/` — a small port for reading/writing the API key setting (so the HTTP service and the profile page don't touch `localStorage` directly).
- `src/infrastructure/http/HttpOrderConversionService.ts` (+ test) — adds the header from the configured key.
- `src/infrastructure/cdi/CDI.ts` — wires the settings store into the conversion service and exposes it to the UI.
- `src/infrastructure/web/pages/profile-page.ts` — new API-key row.
- `src/infrastructure/http/order-conversion-service.openapi.yaml` — documents the header.
- The conversion service itself must accept (and, if it wants, require) `X-API-Key`; when it is served cross-origin its CORS configuration must allow that header in preflight. No new dependencies.
