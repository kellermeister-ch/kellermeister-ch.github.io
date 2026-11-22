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
