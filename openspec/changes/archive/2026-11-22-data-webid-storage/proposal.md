# Proposal

## Why

The WebID the user types at login is only used to find the identity provider. After the redirect, everything — the identity the local data belongs to, the profile that is read, and the Pod storage that is used — comes from the WebID in the provider's token. When the provider logs in a different account (a wrong pick on the consent screen, an issuer from the issuer dialog that does not hold that account, or an account with several WebIDs), Kellermeister silently works with that other account's Pod. The user asked for the data of the WebID they typed, so that WebID must decide which Pod is used.

## What Changes

- The app distinguishes two WebIDs:
  - the **data WebID** — the one the user typed; its profile's `pim:storage` is the Pod the app reads and writes, and local data belongs to it;
  - the **login WebID** — the one the identity provider authenticated; every Pod request is made with its session.
  When they are equal (the normal case) nothing visible changes.
- The typed WebID is persisted before the OIDC redirect and used after it. A restored session uses the recorded data WebID.
- When the login WebID differs from the typed WebID, the user must confirm ("Angemeldet als B — Daten von A verwenden?") or log out. The confirmation is remembered for that pair, so restored sessions don't ask again.
- When the login WebID has no access to the data WebID's Kellermeister container, the user is told so and logged out — **before** any local data is deleted or the identity switch is carried out.
- Synchronization only runs when the session's WebID is the login WebID recorded for the current data WebID (instead of "the recorded WebID equals the session WebID").
- Existing installs (only one WebID recorded) treat it as both data and login WebID; no migration step.
- The profile page shows "Daten von" (data WebID) and, when different, "Angemeldet als" (login WebID), and reads the data WebID's profile for storage/inbox.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `solid-login`: the typed WebID becomes the data WebID; its storage is used; a different login WebID needs confirmation; missing access is reported.
- `identity-scoped-local-data`: local data belongs to the data WebID (not the WebID that authenticated); the switch question and deletion scope are expressed in terms of it.
- `pod-synchronization`: the container base is resolved under the data WebID's storage.
- `profile-overview`: the profile page shows the data WebID and, if different, the login WebID.

## Impact

- `src/infrastructure/web/pages/landing-page.ts` — persist typed WebID before `login()`; rework `sessionChangedCallback` (data WebID, confirmation dialog, access check, storage from data WebID's profile).
- `src/application/ports/AppStateStore.ts`, `src/infrastructure/local/IndexedDbAppStateStore.ts` — record login WebID and the pending typed WebID.
- `src/application/identity/SwitchIdentity.ts` — record both WebIDs; deletion clears both.
- `src/application/sync/SynchronizeWithPod.ts`, `src/application/sync/PendingSync.ts` — adoption guard uses the recorded login WebID.
- `src/infrastructure/solid/podContainerResolution.ts` — access probe before adoption; clear error on 401/403.
- `src/infrastructure/web/pages/profile-page.ts` — WebID rows.
- Unit tests for the above; e2e with a second account (no access → refused; access granted → data from A).
- Only works across WebIDs if the data WebID's Pod grants the login WebID access to `private/kellermeister/` (read, write, create). Default Pods only grant their owner.
