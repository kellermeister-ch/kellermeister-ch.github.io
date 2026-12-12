# Proposal

## Why

The bottle-count dialog on the cellar page can only add bottles, so its entry point in the rating dialog is a "+" button. Users also need to correct the count downwards (e.g. after miscounting, or after an inventory check), and today the only way to remove a bottle is to dispose of it to Altglass, which records it as drunk. The button should look like an edit action and the dialog should be a full count correction.

## What Changes

- The button in the upper right corner of the rating dialog shows a pencil icon instead of "+", and its accessible name changes from "Flaschen hinzufügen" to "Anzahl bearbeiten".
- The bottle-count dialog accepts any whole number from 0 upwards. "Aktualisieren" is enabled whenever the entered number differs from the current count.
- **BREAKING (behaviour)**: entering a number lower than the current count permanently deletes the difference. Bottles of that product in the current cellar are deleted from local storage and the Pod. They are not moved to Altglass, get no disposal date and no rating. The product resource is kept.
- Entering 0 deletes all bottles of that product in the cellar, and the row disappears.
- Increasing the count behaves as before (new bottles of the same product).

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `cellar-bottle-count-adjust`: the "+" button becomes a pencil (edit) button; the requirement "The count cannot be lowered" is replaced by lowering the count, which deletes bottles.

## Impact

- `src/infrastructure/web/pages/cellar-page.ts`: rating-dialog button icon and label, count validation, confirm handler, passing the row's bottles to the dialog.
- `src/application/KellermeisterService.ts`: new use case that permanently deletes a given number of a product's bottles from a cellar.
- `e2e/specs/add-bottles.spec.ts`: button name and the "lower value is disabled" assertion change. New e2e coverage for decrementing.
- Sync: deletions go through the existing bottle repository delete (already used by Altglass swipe-to-delete), so they are synchronized to the Pod.
