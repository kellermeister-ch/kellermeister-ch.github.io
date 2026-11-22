# Design

## Context

Today one WebID does everything: `sessionChangedCallback` (`landing-page.ts`) takes `session.info.webId` (the WebID in the provider's token) and uses it for `adoptIdentity`, for the profile read, and therefore for the storage. The typed WebID is used before the redirect only — for the issuer lookup and the identity-switch question (`chooseIdentitySwitchIfNeeded`, whose answer is stored against the typed WebID as `IdentitySwitchDecision`) — and is otherwise lost. The adoption guards compare the recorded WebID with the session WebID: `SynchronizeWithPod.execute()` (`recordedWebId !== sessionWebId` → `IdentityNotAdoptedError`, and `pending.webId !== sessionWebId` for a pending Pod replacement) and `PendingSync.run()`. `SwitchIdentity.check/switchTo` work on a single `AppStateStore.webId`. The `@inrupt/solid-client-authn-browser` `login()` call has no way to pass the typed WebID to the identity provider, so the provider alone decides which WebID is authenticated. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- The typed WebID (data WebID) decides the storage, the identity of the local data, and the switch question — before and after the redirect, and on restored sessions.
- A mismatch between typed and authenticated WebID is never silent.
- A login WebID without access fails clearly, before anything local is changed.

**Non-Goals:**
- Granting access. The app does not edit ACLs/ACRs on the data WebID's Pod; the owner has to grant the login WebID access beforehand.
- Asking the identity provider for a specific WebID (not supported by the client library).
- Supporting several data WebIDs on one device at the same time.

## Decisions

**1. Two recorded WebIDs in `AppStateStore`.** `getWebId/setWebId` keep their key and now mean the *data WebID* (so existing records need no migration). New: `getLoginWebId/setLoginWebId` (the WebID the session for that data WebID is authenticated as) and `getPendingLogin/setPendingLogin` (`{webId}` = the typed WebID, written right before `login()` and cleared once the session is adopted or rejected). A helper `effectiveLoginWebId()` returns `loginWebId ?? webId`, which is how a legacy record (only `webId`) counts as both. Alternative — store the typed WebID only in `localStorage` like the history — rejected: it is identity state and must be cleared together with the rest by the deletion.

**2. Data WebID after the redirect: `pendingLogin.webId ?? recorded webId ?? session.webId`.** A fresh login uses what was typed; a restored session uses the recorded data WebID; a session with nothing recorded (first use without the dialog, e.g. an old session) falls back to the authenticated WebID, i.e. today's behaviour.

**3. New order in `sessionChangedCallback`.**
   1. Determine `dataWebId` (decision 2) and `loginWebId = session.webId`.
   2. **Mismatch confirmation** if `loginWebId !== dataWebId` and the recorded pair is not already `(dataWebId, loginWebId)`: dialog "Andere Anmeldung" — "Du bist als **B** angemeldet. Daten von **A** verwenden?" with **Daten von A verwenden** / **Abmelden**. Abmelden → `logout()`, clear `pendingLogin`, stop.
   3. Read `dataWebId`'s profile with the authenticated fetch; require exactly one `pim:storage` (as today).
   4. **Access probe** (decision 4). 401/403 → alert "B hat keinen Zugriff auf den Kellermeister-Speicher von A.", `logout()`, clear `pendingLogin`, stop.
   5. `adoptIdentity(dataWebId, loginWebId)` — unchanged switch logic, keyed on `dataWebId`; the remembered `IdentitySwitchDecision` is stored against the typed WebID, which is now the same WebID, so the "ask only once" path works even when B ≠ A. May reload (keep-pod/keep-local), as today.
   6. Resolve the container under the data WebID's storage, `setPodContainerBase`, clear `pendingLogin`, `PendingSync.run()`, `loadCellars()`.
   Steps 2–4 run before 5, so declining or a refused access never deletes or replaces local data — the spec requires that. After a switch reload, step 2 sees the recorded pair and does not ask again.

**4. Access probe = authenticated `GET` (with `Accept: text/turtle`) of `{storage}private/kellermeister/v1/`, falling back to `{storage}private/` on 404.** 2xx → fine. 404 on the container and 2xx/404 on `private/` → treat as accessible (the container is provisioned later and a write refusal surfaces then). 401/403 on either → no access. Implemented as `probeKellermeisterAccess(storageRoot, fetch): Promise<"ok" | "denied">` next to `resolveKellermeisterContainer`, unit-tested with a fake fetch. Alternative — rely on `resolveKellermeisterContainer` failing — rejected because it runs after the switch.

**5. `SwitchIdentity.switchTo(dataWebId, loginWebId, choice?)`.** Records both WebIDs (data first semantics unchanged: wipe → then record). `check(dataWebId)` stays keyed on the data WebID. `keepLocal`'s `PendingPodReplacement.webId` is the data WebID.

**6. Adoption guards.** `SynchronizeWithPod.execute()` and `PendingSync.run()` require: a recorded data WebID exists AND `session.webId === effectiveLoginWebId()`. The pending Pod replacement must belong to the recorded data WebID (instead of the session WebID). `IdentityNotAdoptedError` keeps its meaning ("this session is not the one adopted for the local data").

**7. Deletion.** `IndexedDbLocalDataStore.wipe()` (via the app state store) also clears `loginWebId` and `pendingLogin`; the WebID history is still kept.

**8. Profile page.** "WebID" row shows the recorded data WebID (fallback: session WebID); `fetchLoginUserProfile` is called for the data WebID. A new "Angemeldet als" row appears only when `session.webId` differs.

## Risks / Trade-offs

- [Cross-WebID use needs an access grant on the data WebID's Pod, which default Pods don't have] → Clear error before anything changes; documented in the proposal. Users with matching WebIDs are unaffected.
- [Probe says "ok" but writes are refused later (read-only grant)] → The first sync/provisioning fails with the existing "Fehler" sync status; acceptable, read-only grants are unusual for this use.
- [Probe via `private/` fallback could be ambiguous on servers that answer 404 instead of 403 to hide existence] → Treated as accessible; the subsequent provisioning fails visibly. No data is lost because the switch only deletes local data when the user chose so.
- [An old session restored on a device with a recorded data WebID A but `session.webId` = C and no pending login] → Not the recorded login WebID → mismatch confirmation is shown for (A, C); declining logs out. Safe default.
- [More state across a redirect] → `pendingLogin` is cleared on every terminal path (adopted, declined, denied, switch cancelled); a stale entry only affects the next session establishment and is overwritten by the next login.

## Migration Plan

No data migration: an existing `webId` record becomes the data WebID and, with no `loginWebId`, also the effective login WebID. Rollback: the old code reads only `webId`, which keeps its meaning for every same-WebID device; a device that used a different login WebID would, after rollback, see `IdentityNotAdoptedError` until it logs in again.
