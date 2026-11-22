# solid-login Specification

## Purpose
Defines how the user starts a Solid login from a WebID: the WebID profile is resolved and the OIDC issuer to authenticate with is determined, asking the user when the profile lists several.

## Requirements

### Requirement: The user chooses the OIDC issuer when the WebID lists several

When the WebID profile entered at login lists more than one distinct `solid:oidcIssuer`, the system SHALL show a dialog listing every distinct issuer and SHALL start the login with the issuer the user picks. The dialog SHALL offer **Abbrechen**, which starts no login and leaves the app as it was.

#### Scenario: Two issuers listed
- **WHEN** the user logs in with a WebID whose profile lists the issuers `https://idp-a.example/` and `https://idp-b.example/`
- **THEN** a dialog lists both issuers
- **AND** no login has started yet

#### Scenario: The chosen issuer is used
- **WHEN** the issuer dialog is shown and the user picks `https://idp-b.example/`
- **THEN** the login is started with `https://idp-b.example/`, regardless of the order of the issuers in the profile

#### Scenario: Cancelling the issuer choice
- **WHEN** the issuer dialog is shown and the user chooses Abbrechen (or dismisses the dialog)
- **THEN** no login is started
- **AND** the local data and the device's recorded WebID are unchanged
- **AND** the user is not asked about switching identity

#### Scenario: Duplicate issuers are listed once
- **WHEN** the profile lists the same issuer URL twice alongside a second, different issuer
- **THEN** the dialog lists two issuers, each once

### Requirement: A single OIDC issuer is used without asking

When the WebID profile lists exactly one distinct `solid:oidcIssuer`, the system SHALL start the login with that issuer without showing the issuer dialog.

#### Scenario: One issuer listed
- **WHEN** the user logs in with a WebID whose profile lists exactly one issuer
- **THEN** the login starts with that issuer
- **AND** no issuer dialog is shown

#### Scenario: One issuer listed twice
- **WHEN** the profile lists the same issuer URL twice and no other issuer
- **THEN** the login starts with that issuer without showing the issuer dialog

### Requirement: A WebID without an OIDC issuer is reported

When the WebID profile lists no `solid:oidcIssuer`, the system SHALL NOT start a login and SHALL keep the WebID dialog open with an error stating that the profile names no identity provider.

#### Scenario: No issuer listed
- **WHEN** the user confirms a WebID whose profile contains no `solid:oidcIssuer`
- **THEN** no login is started
- **AND** the WebID dialog stays open and shows an error that the profile names no identity provider

### Requirement: The issuer is chosen before the identity-switch question

When logging in with a WebID different from the one last used on the device, the issuer SHALL be determined (and, if several, chosen) before the user is asked how to handle the local data of the previous WebID.

#### Scenario: Switching WebID with several issuers
- **WHEN** a different WebID than the device's last one is entered and its profile lists several issuers
- **THEN** the issuer dialog is shown first
- **AND** only after an issuer is picked is the identity-switch question shown

#### Scenario: Cancelling the issuer choice skips the identity-switch question
- **WHEN** a different WebID is entered, its profile lists several issuers, and the user cancels the issuer dialog
- **THEN** the identity-switch question is not shown and no choice about local data is recorded

### Requirement: The typed WebID determines the Pod that is used

The WebID the user confirms in the login dialog SHALL become the data WebID. It SHALL be persisted before the login flow leaves the application and SHALL be used after the user returns. The Pod storage SHALL be taken from the data WebID's profile, not from the profile of the WebID the identity provider authenticated. All Pod requests SHALL be made with the authenticated session.

#### Scenario: Same WebID typed and authenticated
- **WHEN** the user types WebID A and the identity provider authenticates A
- **THEN** the storage from A's profile is used
- **AND** no additional question is asked

#### Scenario: Storage comes from the typed WebID
- **WHEN** the user types WebID A, the identity provider authenticates WebID B, and the user confirms continuing
- **THEN** the Kellermeister container is resolved under the storage listed in A's profile
- **AND** the storage listed in B's profile is not used

#### Scenario: A restored session keeps the data WebID
- **WHEN** a session for B was established for data WebID A and the app is reloaded
- **THEN** the storage from A's profile is used again without asking

### Requirement: A different authenticated WebID must be confirmed

When the WebID authenticated by the identity provider differs from the typed WebID, the system SHALL ask the user, before the session is used and before any local data is changed, whether to use the typed WebID's data while logged in as the authenticated one. Declining SHALL log out and change nothing. A confirmed pair SHALL NOT be asked again for restored sessions.

#### Scenario: Different WebID authenticated
- **WHEN** the user types A and the identity provider authenticates B
- **THEN** the user is told they are logged in as B and asked whether to use the data of A
- **AND** nothing is read from or written to A's Pod before the user answers

#### Scenario: Declining logs out
- **WHEN** the user declines using A's data while logged in as B
- **THEN** the session is logged out
- **AND** no local data is deleted and the recorded WebIDs are unchanged

#### Scenario: Confirmed pair is not asked again
- **WHEN** the user confirmed B for A and the session is restored later
- **THEN** no question is asked

### Requirement: Missing access to the data WebID's Pod is reported

When the authenticated session is refused access (401 or 403) to the data WebID's Kellermeister container, the system SHALL inform the user that the login WebID has no access to the data WebID's Pod and SHALL log out. This check SHALL happen before any local data is deleted or replaced for an identity switch.

#### Scenario: Logged in as a WebID without access
- **WHEN** the user types A, is authenticated as B, confirms, and A's Pod refuses B access to the Kellermeister container
- **THEN** the user is told that B has no access to A's Pod
- **AND** the session is logged out
- **AND** no local data is deleted and the recorded WebIDs are unchanged

#### Scenario: Logged in as a WebID with access
- **WHEN** A's Pod grants B read and write access to the Kellermeister container
- **THEN** the login completes and the data of A's Pod is synchronized
