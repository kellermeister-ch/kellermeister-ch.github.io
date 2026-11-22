# Profile Overview

## Purpose

The profile page gives the user an overview of their Kellermeister data. It presents the user's cellars in a "Keller" group, allowing the user to see the cellars they own, add a new cellar, and delete an empty cellar (or navigate to a non-empty cellar's page to empty it first). This overview is available local-first, so it works even without an authenticated Solid session.

## Requirements

### Requirement: Profile page lists existing cellars
The profile page SHALL display the names of the user's cellars in its "Keller" group. The list SHALL include every existing cellar EXCEPT those with a negative `displayOrder` (e.g. the well-known `cellarwork`/`altglass` cellars); a cellar with a zero or absent `displayOrder` SHALL be shown. The list SHALL be available local-first (without requiring an authenticated session).

#### Scenario: Existing cellars are listed
- **WHEN** the profile page is opened and one or more cellars with a non-negative displayOrder exist
- **THEN** the "Keller" group shows the name of each such cellar

#### Scenario: Cellars with a negative displayOrder are hidden
- **WHEN** the profile page is opened and some cellars have a negative displayOrder
- **THEN** those cellars are NOT listed in the "Keller" group
- **AND** cellars with a zero or absent displayOrder are still listed

#### Scenario: No cellars to show
- **WHEN** the profile page is opened and no cellars exist (or the list has not loaded yet)
- **THEN** the "Keller" group shows a neutral placeholder rather than an empty or broken value, and no error is raised

#### Scenario: Cellars are shown while logged out
- **WHEN** the profile page is opened without an authenticated Solid session but cellars exist locally
- **THEN** the "Keller" group still lists those cellars

### Requirement: Profile page can add a new cellar
The profile page SHALL provide an action, positioned on the right side of the "Keller" group, to create a new cellar. Invoking it SHALL prompt for a cellar name and, when a name is provided, create the cellar and refresh the displayed list so the new cellar appears.

#### Scenario: Add a new cellar from the profile page
- **WHEN** the user activates the add-cellar action in the "Keller" group and provides a name
- **THEN** a new cellar with that name is created
- **AND** the "Keller" group's list refreshes to include the new cellar

#### Scenario: Cancelling the add-cellar prompt
- **WHEN** the user activates the add-cellar action but cancels or provides no name
- **THEN** no cellar is created and the list is unchanged

### Requirement: Profile page can delete an empty cellar
The profile page SHALL provide, behind each listed cellar name, a delete action. When the cellar contains no bottles, activating the action SHALL first ask the user to confirm the deletion; the cellar SHALL be deleted and the list refreshed only if the user confirms, and if the user cancels the cellar SHALL NOT be deleted and the list SHALL remain unchanged. When the cellar still contains bottles, the action SHALL NOT delete it and SHALL instead show an informational dialog explaining that a cellar containing bottles cannot be deleted; from that dialog the user MAY navigate to the cellar's page (to empty it) or dismiss the dialog.

#### Scenario: Confirming deletion of an empty cellar
- **WHEN** the user activates the delete action for a cellar that contains no bottles and confirms the prompt
- **THEN** the cellar is deleted
- **AND** the "Keller" list refreshes so the cellar no longer appears

#### Scenario: Cancelling deletion of an empty cellar
- **WHEN** the user activates the delete action for a cellar that contains no bottles but cancels the confirmation prompt
- **THEN** the cellar is NOT deleted
- **AND** the "Keller" list remains unchanged

#### Scenario: Delete action on a non-empty cellar shows an informational dialog
- **WHEN** the user activates the delete action for a cellar that still contains one or more bottles
- **THEN** an informational dialog is shown stating that a cellar containing bottles cannot be deleted
- **AND** the cellar is NOT deleted

#### Scenario: Navigating to the cellar from the informational dialog
- **WHEN** the informational dialog for a non-empty cellar is shown and the user chooses to go to the cellar
- **THEN** the app navigates to that cellar's page

#### Scenario: Dismissing the informational dialog
- **WHEN** the informational dialog for a non-empty cellar is shown and the user dismisses it
- **THEN** the dialog closes, the cellar is NOT deleted, and the app stays on the profile page

### Requirement: Cellar delete controls are presented consistently
The delete controls in the profile page's "Keller" list SHALL be rendered without a border. They SHALL be positioned close to the cellar names (immediately following the names, not pushed to the far edge of the row) AND SHALL be vertically aligned with one another, sharing a common horizontal position regardless of the individual cellar names' lengths.

#### Scenario: Delete controls are borderless, close to the names, and aligned
- **WHEN** the "Keller" list shows two or more cellars whose names differ in length
- **THEN** each cellar's delete control is rendered without a border
- **AND** the delete controls appear directly after the names (close to the labels, not at the far edge)
- **AND** the delete controls line up along a common vertical line

### Requirement: Profile page can upload a file to the Pod inbox
The profile page SHALL offer, in the "Inbox Upload" row of its "Debug" section, a control that uploads one or more files chosen by the user to the Pod inbox container `{storageRoot}inbox/kellermeister/` using the authenticated Solid session. The upload SHALL be available only while an authenticated session exists AND the Pod container base is resolved — the same precondition as reading unprocessed orders from the inbox — and SHALL state which precondition is unmet when it is unavailable. The upload SHALL NOT replace an existing inbox resource. The file SHALL be uploaded with the content type reported by the browser, falling back to `text/turtle` when the browser reports none, so that an uploaded order is stored as an RDF resource that inbox ingestion can read. The system SHALL NOT validate the contents of the file. When several files are chosen, each SHALL be uploaded and SHALL be reported individually: a failure for one file SHALL NOT prevent the remaining files from being uploaded, nor suppress the results of those that succeeded.

#### Scenario: A chosen file is uploaded to the inbox
- **WHEN** the user picks a file while logged in with a resolved Pod container base
- **THEN** the file is written into `{storageRoot}inbox/kellermeister/` using the authenticated session
- **AND** no resource already present in the inbox is replaced

#### Scenario: A Turtle file with no browser-reported type is stored as RDF
- **WHEN** the chosen file is uploaded and the browser reports no content type for it (as is usual for `.ttl`)
- **THEN** it is uploaded as `text/turtle`
- **AND** it is therefore readable by inbox order ingestion rather than stored as an opaque file

#### Scenario: A file whose type the browser knows keeps that type
- **WHEN** the chosen file is uploaded and the browser reports a content type for it
- **THEN** it is uploaded with that content type

#### Scenario: The created resource is reported back
- **WHEN** an upload succeeds
- **THEN** the URL of the resource that was created is shown in the row
- **AND** the URL is shown because the server assigns the name, so it cannot be derived from the chosen file name

#### Scenario: Several chosen files are all uploaded
- **WHEN** the user picks more than one file
- **THEN** every chosen file is uploaded into the inbox
- **AND** each one is reported separately with its own created URL

#### Scenario: One failure among several does not stop or hide the others
- **WHEN** several files are uploaded and one of them fails
- **THEN** the remaining files are still uploaded
- **AND** the failing file is reported as failed while the successful ones are still reported with their URLs

#### Scenario: A failed upload says why
- **WHEN** an upload fails (for example the server rejects it or the network drops)
- **THEN** the failure is reported in the row
- **AND** no success is indicated

#### Scenario: Upload is unavailable without a session or a resolved container
- **WHEN** the profile page is shown without an authenticated session, or before the Pod container base is resolved
- **THEN** the upload control is unavailable
- **AND** the reason it is unavailable is stated

#### Scenario: The contents of the file are not checked
- **WHEN** the chosen file is not a well-formed order
- **THEN** it is uploaded unchanged and the upload is reported as successful
- **AND** the problem surfaces where orders are ingested, not at upload time

### Requirement: Profile page sections are ordered with Kellermeister first

The profile page SHALL present its sections in this order, top to bottom: **"Kellermeister"**, **"Solid Profil"**, **"Solid Apps"**, **"Debug"**. The "Kellermeister" section — which holds the app version, the bottle total, and the "Keller" group with its add and delete actions — SHALL be the first section, so the page opens on the user's own cellar data rather than on Solid account details.

#### Scenario: Kellermeister is the first section
- **WHEN** the profile page is opened
- **THEN** the first section shown is "Kellermeister"
- **AND** it appears above the "Solid Profil" section

#### Scenario: The remaining sections keep their relative order
- **WHEN** the profile page is opened
- **THEN** the sections read, in order: "Kellermeister", "Solid Profil", "Solid Apps", "Debug"

#### Scenario: Section contents are unaffected by the ordering
- **WHEN** the profile page is opened
- **THEN** each section shows exactly the rows it did before, with its actions working as specified elsewhere in this capability

### Requirement: The profile page is labelled "Kellerprofil"

The profile page SHALL be titled **"Kellerprofil"**, and the footer action that navigates to it SHALL carry the same label. The name distinguishes the user's Kellermeister profile from the "Solid Profil" section shown within the page, which keeps its own name.

#### Scenario: The page title
- **WHEN** the profile page is opened
- **THEN** its header reads "Kellerprofil"

#### Scenario: The footer action
- **WHEN** any page showing the app footer is displayed
- **THEN** the footer action leading to the profile page is labelled "Kellerprofil"
- **AND** activating it opens the profile page

#### Scenario: The Solid section keeps its own name
- **WHEN** the profile page is opened
- **THEN** the section listing the Solid account details is still headed "Solid Profil"

### Requirement: The bottle total leaves out Altglass
The "Flaschen" row in the profile page's "Kellermeister" section SHALL show the number of bottles whose cellar is not the Altglass cellar. Bottles in the Kellerarbeit cellar and bottles without a cellar SHALL be counted.

#### Scenario: Bottles in regular cellars and Altglass
- **WHEN** there are 120 bottles in regular cellars, 8 in Kellerarbeit and 214 in Altglass
- **THEN** the "Flaschen" row shows `128`

#### Scenario: No bottles in Altglass
- **WHEN** there are 50 bottles and none of them is in Altglass
- **THEN** the "Flaschen" row shows `50`

#### Scenario: No bottles at all
- **WHEN** there are no bottles
- **THEN** the "Flaschen" row shows `0`

#### Scenario: Count is available without a session
- **WHEN** the profile page is opened while logged out, with bottles in the local store
- **THEN** the count is shown from the local data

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
