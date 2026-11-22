# Spec Delta

## ADDED Requirements

### Requirement: Profile page shows whose data is used and who is logged in

The "Solid Profil" section SHALL show the data WebID — whose Pod and data are used — in its "WebID" row, and the profile details shown there (name, storage, OIDC issuer, type indexes) SHALL be read from the data WebID's profile. When the session is authenticated as a different WebID, an additional **"Angemeldet als"** row SHALL show that login WebID. When both are equal, the extra row SHALL NOT be shown.

#### Scenario: Same data and login WebID
- **WHEN** the profile page is opened while the data WebID and the login WebID are both A
- **THEN** the "WebID" row shows A
- **AND** no "Angemeldet als" row is shown

#### Scenario: Logged in as a different WebID
- **WHEN** the profile page is opened while the data WebID is A and the session is authenticated as B
- **THEN** the "WebID" row shows A and the storage row shows A's storage
- **AND** an "Angemeldet als" row shows B

#### Scenario: Logged out
- **WHEN** the profile page is opened without a session but with a recorded data WebID A
- **THEN** the "WebID" row shows A
- **AND** no "Angemeldet als" row is shown
