# Spec Delta

## ADDED Requirements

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
