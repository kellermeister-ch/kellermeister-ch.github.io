# Proposal

## Why

The Solid protocol allows a WebID profile to list several `solid:oidcIssuer` triples — for example a Pod provider's own identity provider plus a second one the user trusts. Kellermeister currently always logs in with the first issuer it reads, so a user whose preferred provider isn't listed first cannot log in with it; the order of triples in RDF isn't even guaranteed. A WebID with no issuer at all makes the login silently do nothing.

## What Changes

- When the WebID entered at login lists **more than one** OIDC issuer, a dialog asks which issuer to log in with, listing each issuer and offering **Abbrechen**. Login proceeds with the chosen issuer.
- With exactly **one** issuer, login proceeds directly as today (no dialog).
- With **no** issuer, the WebID dialog shows an error instead of starting a login.
- Duplicate issuer entries (the same URL listed twice) are shown once.
- The issuer is chosen before the identity-switch question ("Andere WebID"), so cancelling the issuer choice changes nothing.

## Capabilities

### New Capabilities

- `solid-login`: how the user starts a Solid login from a WebID — resolving the WebID profile and choosing the OIDC issuer to authenticate with.

### Modified Capabilities

_None._ The identity-switch behaviour in `identity-scoped-local-data` is unchanged; it simply runs after the issuer is chosen.

## Impact

- `src/infrastructure/web/pages/landing-page.ts` — issuer-choice dialog and the login sequence in `handleLoginClick` / `handleWebIdOk`.
- `src/domain/Solid/WebIDProfile.ts` — de-duplicated issuer list (+ unit test).
- e2e: a new spec that serves the test WebID with an extra issuer and logs in through the dialog.
- No new dependencies; no data or Pod changes.
