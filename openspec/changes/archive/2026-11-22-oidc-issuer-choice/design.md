# Design

## Context

Login starts in `landing-page.ts`: `handleLoginClick()` opens the WebID dialog via `getWebID()`, whose OK handler `handleWebIdOk()` fetches the profile with `SolidService.getWebIDProfile()` (all `solid:oidcIssuer` values are already read into `WebIDProfile.getIssuerUrls()`), then asks the identity-switch question (`chooseIdentitySwitchIfNeeded`, which *records* the choice in the app state so it survives the redirect), and resolves the profile. `handleLoginClick()` then calls `login(profile.getIssuerUrls()[0])`. With no issuer, that is `login(undefined)` → `.toString()` throws and nothing visible happens. This is the only login entry point (the Sync button calls `handleLoginClick` when logged out). See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- Let the user pick among several issuers; keep the one-issuer path dialog-free.
- Make "no issuer" a visible error.
- Choose the issuer before anything is recorded for the login.

**Non-Goals:**
- Remembering the chosen issuer per WebID or pre-selecting it. Logins are rare (sessions are restored), so asking each time is acceptable; can be added later without changing the dialog.
- Entering an issuer that is not in the profile (the WebID must authorize the issuer, so the app sticks to the listed ones).
- Fetching issuer metadata (names/logos) for display.

## Decisions

**1. Issuer choice happens inside `handleWebIdOk`, between profile fetch and the identity-switch question.** After the profile resolves: 0 issuers → set `webIdError` and keep the WebID dialog open; 1 → use it; ≥2 → close the WebID dialog and `await chooseIssuer(issuers)`. Cancel → resolve `null` (no login, nothing recorded). Only then `chooseIdentitySwitchIfNeeded`. The chosen issuer is passed back with the profile (the resolve type becomes `{profile, issuer}`), and `handleLoginClick` logs in with it. Alternative — choose in `handleLoginClick` after the identity question — rejected: a cancel there would leave a recorded identity-switch choice that later pre-empts the question.

**2. Dialog follows the existing "Andere WebID" dialog pattern.** Same promise-resolver pattern (`_issuerResolve`) and markup (`dialog-overlay` / `role="dialog"` / `aria-label="Anmeldedienst wählen"`), one `dialog-choice` button per issuer in profile order. Each button shows the issuer's host (readable) with the full URL as the hint line (unambiguous when two issuers share a host). Overlay click and **Abbrechen** cancel. No pre-selection, so a single click picks and proceeds.

**3. De-duplicate in `WebIDProfile`.** The constructor keeps the first occurrence of each issuer, comparing normalized `URL.href` (so `https://idp.example` and `https://idp.example/` are one). This makes the 0/1/many decision a plain `length` check and is unit-testable without the UI.

**4. e2e via a rewritten profile response.** The e2e Pod's test WebID lists one issuer. The new spec uses `page.route` on the WebID document to append a second `solid:oidcIssuer` (a fake `https://idp.invalid/`) to the Turtle, asserts the dialog lists both, picks the real Pod issuer, and completes the normal login. A second check cancels the dialog and asserts no redirect. Profile fetches made by the identity provider itself happen server-side and are unaffected.

## Risks / Trade-offs

- [The profile fetch for login uses the app's `fetch` from `@inrupt/solid-client-authn-browser`, so `page.route` must match its request] → route on the WebID document URL pattern (`**/profile/card*`), which is what the browser requests.
- [Picking an issuer the WebID lists but which doesn't actually serve that account] → the provider rejects or authenticates someone else; the existing post-login identity check (`adoptIdentity`) already handles a different WebID coming back.
- [Hosts alone could look alike] → full URL shown under each host.

## Migration Plan

None — UI-only behaviour; single-issuer WebIDs behave exactly as before.
