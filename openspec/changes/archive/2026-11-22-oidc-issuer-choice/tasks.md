# Tasks

## 1. Distinct issuers in the profile model

- [x] 1.1 De-duplicate issuers in the `WebIDProfile` constructor (first occurrence wins, compared by normalized `URL.href`) and add `src/domain/Solid/WebIDProfile.test.ts` covering: order preserved, exact duplicates dropped, `https://idp.example` vs `https://idp.example/` treated as one, empty/undefined input → `[]`; verify `npm test` passes

## 2. Login sequence and issuer dialog

- [x] 2.1 In `landing-page.ts` `handleWebIdOk`: after the profile resolves, show the error "Dein WebID-Profil nennt keinen Anmeldedienst (solid:oidcIssuer)." and keep the WebID dialog open when there are 0 issuers; pick the single issuer directly; otherwise close the WebID dialog and await the issuer choice — all before `chooseIdentitySwitchIfNeeded`. A cancelled choice resolves `null` without asking the identity question. Pass the chosen issuer back to `handleLoginClick` (resolve `{profile, issuer}`) and log in with it instead of `getIssuerUrls()[0]`; verify `npx tsc --noEmit` passes
- [x] 2.2 Add the issuer dialog (`role="dialog"`, `aria-label="Anmeldedienst wählen"`), styled like the "Andere WebID" dialog: one `dialog-choice` button per issuer showing its host with the full URL as hint, plus **Abbrechen**; overlay click cancels; verify `npm run build` passes

## 3. End-to-end coverage

- [x] 3.1 Add `e2e/specs/oidc-issuer-choice.spec.ts`: route the test WebID document (`**/profile/card*`) to append a second `solid:oidcIssuer <https://idp.invalid/>`; (a) Abbrechen in the issuer dialog → no navigation to the Pod, still logged out; (b) pick the Pod's issuer → completes login via `completePodLogin` and lands authenticated. Verify `npm run test:e2e -- oidc-issuer-choice` passes
- [x] 3.2 Run the existing single-issuer login path (`npm run test:e2e -- profile-section-order`) to confirm no dialog appears and login still works; verify it passes

## 4. Integration check

- [x] 4.1 Run `npm test` and `npm run build`; verify both pass
