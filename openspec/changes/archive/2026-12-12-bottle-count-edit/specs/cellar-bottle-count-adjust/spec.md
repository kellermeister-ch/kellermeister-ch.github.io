# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: The rating dialog offers adding bottles`
- TO: `### Requirement: The rating dialog offers editing the bottle count`

## MODIFIED Requirements

### Requirement: The rating dialog offers editing the bottle count
The rating dialog SHALL show a pencil (edit) button in its upper right corner, with the accessible name "Anzahl bearbeiten". Activating it SHALL close the rating dialog and open the bottle-count dialog for the same product and cellar.

#### Scenario: Pencil button instead of "+"
- **WHEN** the rating dialog for "Agrapart 7 Crus" is open
- **THEN** the upper right corner shows a pencil icon button named "Anzahl bearbeiten", and no "+" button is shown

#### Scenario: Open the bottle-count dialog
- **WHEN** the rating dialog for "Agrapart 7 Crus" is open and the user activates the pencil button
- **THEN** the bottle-count dialog for "Agrapart 7 Crus" is shown, and the rating dialog is no longer shown

## REMOVED Requirements

### Requirement: The count cannot be lowered
**Reason**: The bottle-count dialog now corrects the count in both directions.
**Migration**: Lowering the count deletes bottles; see "Lowering the count deletes bottles" and "Aktualisieren requires a changed whole number".

## ADDED Requirements

### Requirement: Aktualisieren requires a changed whole number
"Aktualisieren" in the bottle-count dialog SHALL be enabled only while the entered value is a whole number greater than or equal to 0 and different from the current count.

#### Scenario: Same value
- **WHEN** the input still shows the current count
- **THEN** "Aktualisieren" is disabled

#### Scenario: Lower value
- **WHEN** the row shows 3 bottles and the user enters 2
- **THEN** "Aktualisieren" is enabled

#### Scenario: Invalid value
- **WHEN** the user enters -1, 1.5, or clears the input
- **THEN** "Aktualisieren" is disabled

### Requirement: Lowering the count deletes bottles
When the user enters a number lower than the current count and activates "Aktualisieren", the system SHALL permanently delete exactly the difference from that product's bottles in the current cellar, persisted and synchronized to the Pod. Afterwards the dialog SHALL close, and the row and header counts SHALL show the new total.

#### Scenario: Decrease from 5 to 3
- **WHEN** the row shows 5 bottles and the user enters 3 and activates "Aktualisieren"
- **THEN** 2 bottles of that product are deleted from the current cellar
- **AND** the row shows 3, the header count decreases by 2, and the Altglass cellar count is unchanged

#### Scenario: Decrease to 0
- **WHEN** the row shows 2 bottles and the user enters 0 and activates "Aktualisieren"
- **THEN** both bottles are deleted and the row is no longer shown in the cellar

#### Scenario: Deletion survives a reload
- **WHEN** bottles have been removed and the cellar page is reloaded
- **THEN** the row still shows the lowered count

### Requirement: Removed bottles are deleted, not disposed
Bottles removed by lowering the count SHALL NOT be moved to Altglass, and SHALL NOT get a disposal date or rating. The product resource and the product's bottles in other cellars SHALL be kept.

#### Scenario: Altglass and other cellars untouched
- **WHEN** the product has 5 bottles in "Hütte" and 2 in "Luzern", and the user lowers the count in "Hütte" to 3
- **THEN** "Luzern" still shows 2 bottles of the product, the Altglass count is unchanged, and the product's details are still shown in "Hütte"
