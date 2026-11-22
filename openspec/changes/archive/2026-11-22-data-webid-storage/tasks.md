# Tasks

## 1. Recorded WebIDs

- [x] 1.1 Extend `AppStateStore` with `getLoginWebId/setLoginWebId`, `getPendingLogin/setPendingLogin` (`{webId}`), and an `effectiveLoginWebId()` helper (`loginWebId ?? webId`); document that `webId` is now the data WebID. Implement in `IndexedDbAppStateStore` and every test fake; verify `IndexedDbAppStateStore.test.ts` covers set/get/clear of the new fields and the legacy fallback, and `npm test` passes
- [x] 1.2 Make the local deletion (`IndexedDbLocalDataStore.wipe()` / app state clear) remove `loginWebId` and `pendingLogin` while keeping the WebID history; verify with a case in `IndexedDbLocalDataStore.test.ts`

## 2. Identity switch and sync guards

- [x] 2.1 Change `SwitchIdentity.switchTo(dataWebId, loginWebId, choice?)` to record both WebIDs (wipe → record order unchanged; `PendingPodReplacement.webId` = data WebID); `check(dataWebId)` unchanged; verify updated `SwitchIdentity.test.ts` incl. "same data WebID, different login WebID → proceed, login WebID recorded"
- [x] 2.2 Change the adoption guards in `SynchronizeWithPod.execute()` and `PendingSync.run()` to require a recorded data WebID and `session.webId === effectiveLoginWebId()`; the pending replacement must match the recorded data WebID; verify new cases in `SynchronizeWithPod.test.ts` / `PendingSync.test.ts`: data A + login B with session B syncs; session C does nothing; legacy record (only A) with session A syncs

## 3. Access probe

- [x] 3.1 Add `probeKellermeisterAccess(storageRoot, fetch): Promise<"ok" | "denied">` in `podContainerResolution.ts` (GET `private/kellermeister/v1/`, on 404 GET `private/`; 401/403 → denied, otherwise ok); verify unit tests in `podContainerResolution.test.ts` for 200, 404→200, 404→404, 401, 403

## 4. Login flow

- [x] 4.1 In `landing-page.ts` `handleWebIdOk`, write `setPendingLogin({webId: typed})` right before resolving for `login()` (after the issuer and switch dialogs); verify `npx tsc --noEmit` passes
- [x] 4.2 Rework `sessionChangedCallback` in the order of design decision 3: determine data WebID (`pendingLogin ?? recorded ?? session`), mismatch confirmation dialog "Andere Anmeldung" (Daten von A verwenden / Abmelden) unless the recorded pair matches, read the data WebID's profile, access probe (alert + logout on denied), `adoptIdentity(dataWebId, loginWebId)`, resolve container under the data WebID's storage, clear `pendingLogin` on every terminal path; verify `npm run build` passes
- [x] 4.3 Add the confirmation dialog markup (`role="dialog"`, `aria-label="Andere Anmeldung"`) styled like the "Andere WebID" dialog; verify `npm run build` passes

## 5. Profile page

- [x] 5.1 In `profile-page.ts`, show the recorded data WebID in the "WebID" row (fallback session WebID), load the shown profile for the data WebID, and add an "Angemeldet als" row only when `session.webId` differs; update `e2e/specs/profile-section-order.spec.ts` only if its row assertions are affected; verify `npm run build` passes

## 6. End-to-end coverage

- [x] 6.1 Add `e2e/specs/data-webid-storage.spec.ts` using `createAccount()` for a second account B: (a) type the seeded WebID A, log in at the Pod with B's credentials → "Andere Anmeldung" dialog; Abmelden → logged out, local data unchanged; (b) confirm → access denied message and logout (B has no grant on A's `private/`); verify `npm run test:e2e -- data-webid-storage` passes
- [x] 6.2 Extend the spec with the granted case: write an ACR into the per-run Pod copy granting B read/write/append on A's `private/kellermeister/v1/` (incl. member access), log in typing A as B, confirm → A's cellars (e.g. "Hütte") appear and the profile page shows A in "WebID" and B in "Angemeldet als"; verify the spec passes. If CSS does not pick up an on-disk ACR at run time, grant via an authenticated PATCH as A in the test setup instead and note it in the spec
- [x] 6.3 Re-run the existing identity and login e2e specs (`pod-switch`, `oidc-issuer-choice`, `profile-section-order`) to confirm the same-WebID path is unchanged; verify they pass

## 7. Integration check

- [x] 7.1 Run `npm test` and `npm run build`; verify both pass

## 8. Follow-up: push to the data WebID's Pod

- [x] 8.1 `SolidSyncService.synchronize()` fetched the session WebID's profile and gave it to soukai-bis `Sync`, which pushes from `userProfile.storageUrls[0]` — so with a different login WebID new local data was never pushed to the data WebID's Pod (pull worked via the explicit type index). Build the profile from the resolved container base instead (`syncUserProfile`, no profile request); verified by a unit test and by the "with access" e2e case creating a cellar and finding it in A's Pod on disk (and not in B's) — that case fails with the old code
