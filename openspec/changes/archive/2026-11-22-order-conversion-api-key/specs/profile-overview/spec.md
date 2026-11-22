# Spec Delta

## ADDED Requirements

### Requirement: Profile page configures the conversion-service API key

The "Kellermeister" section of the profile page SHALL contain an **"API-Schlüssel"** row where the user can enter, change, and clear the API key sent to the order conversion service. The input SHALL mask the key by default. A changed value SHALL be saved when the user confirms it; saving an empty value SHALL remove the key. The row SHALL be usable without an authenticated Solid session.

#### Scenario: Entering a key
- **WHEN** the user types a key into the "API-Schlüssel" input and confirms it
- **THEN** the key is saved
- **AND** subsequent conversion requests carry it

#### Scenario: The key is masked
- **WHEN** the profile page is opened while a key is saved
- **THEN** the input shows the saved key masked, not as readable text

#### Scenario: Clearing the key
- **WHEN** the user empties the "API-Schlüssel" input and confirms it
- **THEN** no key is saved any more
- **AND** subsequent conversion requests carry no key

#### Scenario: Leading and trailing whitespace is ignored
- **WHEN** the user confirms a key with surrounding spaces (e.g. pasted as ` abc123 `)
- **THEN** the saved key is `abc123`

#### Scenario: Available while logged out
- **WHEN** the profile page is opened without an authenticated Solid session
- **THEN** the "API-Schlüssel" row is shown and a key can be entered, changed, or cleared

### Requirement: The conversion-service API key is stored only on the device

The API key SHALL be stored locally on the device and MUST NOT be written to the Solid Pod or synchronized. It SHALL persist across app reloads, logout, and login on the same device, and SHALL NOT be available on other devices.

#### Scenario: The key survives a reload
- **WHEN** a key has been saved and the app is reloaded
- **THEN** the profile page shows a key is saved and conversion requests carry it

#### Scenario: The key survives logout and login
- **WHEN** a key has been saved and the user logs out and logs in again on the same device
- **THEN** the key is still saved

#### Scenario: The key is not written to the Pod
- **WHEN** a key has been saved and a Pod synchronization runs
- **THEN** no resource in the Pod contains the key
