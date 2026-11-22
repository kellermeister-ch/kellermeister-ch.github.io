# Tasks

## 1. API-key settings port

- [x] 1.1 Add `src/application/ports/OrderConversionSettings.ts` with `getApiKey(): string | null` and `setApiKey(key: string | null): void`; verify `npx tsc --noEmit` passes
- [x] 1.2 Implement `LocalStorageOrderConversionSettings` in `src/infrastructure/local/` (key `km.orderConversionApiKey`; trims input; empty/`null` removes the entry; tolerates missing/throwing `localStorage`) with a vitest covering set/get, trim, clear-on-empty, and persistence across instances; verify `npm test` passes

## 2. Send the header

- [x] 2.1 Give `HttpOrderConversionService` an `OrderConversionSettings` constructor argument and add `X-API-Key` (constant) to the request headers in `convert()` when `getApiKey()` returns a non-empty value, read at request time; verify with new cases in `HttpOrderConversionService.test.ts`: header present with key, absent without key, absent after clearing, new value after changing — and body unchanged; `npm test` passes
- [x] 2.2 Wire one `LocalStorageOrderConversionSettings` instance in `CDI` into `HttpOrderConversionService` and expose it via `getOrderConversionSettings()`; leave `MockOrderConversionService` untouched; verify `npm run build` passes and the existing `MockOrderConversionService.test.ts` still passes
- [x] 2.3 Document the optional `X-API-Key` header in `order-conversion-service.openapi.yaml` (`securitySchemes.apiKey`, optional `security` on the operation, `401`/`403` responses, CORS note on allowing the header); verify the YAML still parses (`yq . src/infrastructure/http/order-conversion-service.openapi.yaml`)

## 3. Profile page row

- [x] 3.1 Add an "API-Schlüssel" row to the "Kellermeister" section of `profile-page.ts` (below "Keller"): `<input type="password" autocomplete="off">` pre-filled from `getOrderConversionSettings().getApiKey()`, saving via `setApiKey` on `change`; style consistent with the other `group` rows; verify `npm run build` passes and, in the dev server, entering/clearing a key and reloading shows the expected masked value
- [x] 3.2 Add e2e spec `e2e/specs/order-conversion-api-key.spec.ts`: enter a key on the profile page, reload and check it is still set (masked input), run the photo-add flow against a routed conversion endpoint and assert the request carries `X-API-Key`; clear the key and assert the next request has no such header; verify `npm run test:e2e -- order-conversion-api-key` passes

## 4. Integration check

- [x] 4.1 Run `npm test`, `npm run build`, and the existing `photo-order-capture` and `profile-section-order` e2e specs to confirm nothing regressed; verify all pass
  - Result: `npm test` 339/339, build OK, `profile-section-order` + `order-conversion-api-key` e2e pass. `photo-order-capture` e2e fails before reaching conversion: it expects a "Kellerarbeit" button on the landing page, which the app no longer shows (pre-existing, unrelated to this change).
