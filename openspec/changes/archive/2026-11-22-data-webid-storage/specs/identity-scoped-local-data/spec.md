# Spec Delta

## MODIFIED Requirements

### Requirement: Local data belongs to the WebID last used on the device
The system SHALL treat the locally stored data as belonging to the data WebID last used on this device — the WebID the user typed at login, which may differ from the WebID the identity provider authenticated — recorded as the persisted WebID. Alongside it the system SHALL record the login WebID the session was authenticated as. When a session is established for a data WebID that differs from the recorded one, the system SHALL apply the user's choice of which data to keep before the new session is used — that is, before the Pod container base is resolved and before any synchronization run. When the user keeps the Pod's data, the local data SHALL be deleted. When the user keeps the local data, it SHALL become the new data WebID's data and the previous identity's Pod SHALL NOT be written to. Local data that the user did not choose to keep SHALL NOT be readable by a session for a different data WebID, and SHALL NOT be synchronized into a different data WebID's Pod. If the chosen outcome cannot be carried out, the system SHALL NOT adopt the session and SHALL inform the user why, rather than proceeding with the previous identity's data in place. A device that recorded only one WebID before this distinction existed SHALL treat it as both the data WebID and the login WebID.

#### Scenario: Logging in with a different WebID deletes the previous identity's data
- **WHEN** a session is established for a data WebID that differs from the recorded one and the user chooses to keep the Pod's data
- **THEN** the local data of the previous identity is deleted before the new session is used
- **AND** no cellar, bottle, product, or order of the previous identity is readable by the new session
- **AND** nothing belonging to the previous identity is synchronized into the new data WebID's Pod

#### Scenario: Keeping the local data hands it to the new identity
- **WHEN** a session is established for a data WebID that differs from the recorded one and the user chooses to keep the local data
- **THEN** no local data is deleted
- **AND** the local cellars, bottles, products and orders are shown to the new session
- **AND** the previous identity's Pod is not modified

#### Scenario: The session is not adopted when the deletion cannot be carried out
- **WHEN** a session is established for a different data WebID, the user chooses to keep the Pod's data, but the local data cannot be deleted (for example because another tab of the application holds the local database open)
- **THEN** the session is not adopted
- **AND** the user is informed that the data could not be deleted and what to do about it
- **AND** the previous identity's data remains intact, so the switch can be retried

#### Scenario: A sync started during the switch does nothing
- **WHEN** a synchronization is triggered for the new session while the switch is still being settled
- **THEN** nothing is read from or written to any Pod
- **AND** a synchronization the user asked for still runs once the switch is complete

#### Scenario: Logging in with the same WebID changes nothing
- **WHEN** a session is established for the same data WebID as the recorded one
- **THEN** no local data is deleted
- **AND** no choice is offered

#### Scenario: First login on a device keeps the data created before it
- **WHEN** a session is established and no WebID has been recorded on this device yet
- **THEN** no local data is deleted and no choice is offered
- **AND** data created offline before logging in remains available, so it can be synchronized to the Pod

#### Scenario: Authenticated as a different WebID with the same data WebID
- **WHEN** the recorded data WebID is A and the user logs in typing A but is authenticated as B and confirms
- **THEN** no local data is deleted and no switch choice is offered
- **AND** B is recorded as the login WebID for A

#### Scenario: A device with only one recorded WebID
- **WHEN** a device recorded WebID A before data and login WebIDs were distinguished and a session for A is restored
- **THEN** A is used as both the data WebID and the login WebID
- **AND** nothing is asked and synchronization works as before

#### Scenario: A sync for a session that is not the recorded login WebID does nothing
- **WHEN** the recorded data WebID is A with login WebID B, and a synchronization runs in a session authenticated as C
- **THEN** nothing is read from or written to any Pod

### Requirement: The user is warned before local data is deleted
On a WebID switch the system SHALL ask the user which data to keep — the local data or the new Pod's data — and SHALL change nothing until the user has chosen. The choice SHALL state what is deleted: the local data, of which data not yet synchronized to the previous Pod is lost, or the new Pod's Kellermeister data. It SHALL show how many cellars and bottles are stored locally. Where the WebID is known before the login flow starts, the system SHALL ask then. It SHALL NOT ask again for the same switch. A switch is determined by the data WebID (the typed WebID), not by the WebID the identity provider authenticates.

#### Scenario: Warning precedes the login flow when the WebID is known in advance
- **WHEN** the user selects a WebID for login that differs from the recorded one
- **THEN** the user is asked whether to keep the local data or the new Pod's data, before the login flow navigates away from the application
- **AND** the question states the number of locally stored cellars and bottles and what each choice deletes

#### Scenario: Cancelling before login leaves everything untouched
- **WHEN** the user is asked before the login flow starts and cancels
- **THEN** no login is started and no data is deleted, locally or on any Pod
- **AND** the previously recorded WebID and its data remain unchanged

#### Scenario: Cancelling after a session was established does not adopt the session
- **WHEN** a session has been established for a different data WebID and the user cancels the choice
- **THEN** no data is deleted, locally or on any Pod
- **AND** the session is not adopted: the system logs out and the previous identity's data remains available

#### Scenario: A confirmed switch is not confirmed twice
- **WHEN** the user has chosen before the login flow started and the session is then established for that data WebID
- **THEN** the chosen outcome is carried out without asking again

#### Scenario: A choice for one WebID does not apply to another
- **WHEN** the user has chosen for one typed WebID before the login flow, but a later login is started with a different typed WebID
- **THEN** the user is asked again for the WebID typed in that later login

#### Scenario: The authenticated WebID does not re-trigger the switch question
- **WHEN** the user has chosen for typed WebID A before the login flow, and the identity provider authenticates a different WebID B which the user confirms
- **THEN** the choice made for A is carried out without asking again
- **AND** the switch question is not asked for B

### Requirement: Scope of the local deletion
The deletion SHALL cover the locally stored domain data (cellars, bottles, products, orders), the locally stored session metadata (the recorded data WebID and login WebID, the last synchronization date, and any remembered synchronization request), and the persisted Pod container base, including any copy of that base held in memory. The deletion SHALL NOT remove the list of WebIDs offered for login, which is device-level convenience state rather than data belonging to an identity. The deletion SHALL be idempotent, so re-running it on already-absent state succeeds without error.

#### Scenario: Identity-scoped state is gone after the switch
- **WHEN** the deletion has been carried out for a WebID switch
- **THEN** no domain data of the previous identity remains
- **AND** the recorded login WebID of the previous identity, the last synchronization date and any remembered synchronization request are gone
- **AND** the Pod container base is treated as unresolved, so the new session resolves it afresh rather than reusing the previous identity's container

#### Scenario: The login WebID list survives the switch
- **WHEN** the deletion has been carried out
- **THEN** the list of WebIDs offered for login still contains the entries the user had typed, including the previous WebID

#### Scenario: Deleting already-absent state succeeds
- **WHEN** the deletion runs against state that is already absent or was only partly written
- **THEN** it completes without error
