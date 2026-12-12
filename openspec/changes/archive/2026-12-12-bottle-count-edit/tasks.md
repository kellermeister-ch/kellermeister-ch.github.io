# Tasks

## 1. Service

- [x] 1.1 Add `KellermeisterService.removeBottlesOfProduct(bottles, cellarId, count)`. It deletes `count` bottles from the list via `bottleRepository.delete`, throws (deleting nothing) if any bottle is not in `cellarId`, ignores `count <= 0`, and clears `cachedBottles`. Add a Vitest unit test next to the existing service tests (deletes exactly `count`, refuses foreign-cellar bottles) and verify `npm test` passes

## 2. Cellar page dialogs

- [x] 2.1 Keep the clicked row's bottle group in the rating and count dialogs instead of a single bottle plus count. Verify that the rating dialog still shows the product name and that "Altglass" still disposes one bottle (existing e2e `rating-on-bottle.spec.ts` passes)
- [x] 2.2 Replace the "+" button with `pencil.svg`, set its label and title to "Anzahl bearbeiten", and rename `.rating-add` to `.rating-edit`. Verify visually at 375px that the icon renders with the same size and colour as before
- [x] 2.3 Replace `isCountIncrease()` with `isCountChange()` (whole number ≥ 0, ≠ current) and set the input `min` to 0. In `handleCountConfirm`, call `addBottlesOfProduct` for a positive difference and `removeBottlesOfProduct` for a negative one, then reload the bottles. Verify with `npm run build`
- [x] 2.4 Update `e2e/specs/add-bottles.spec.ts`: use the button name "Anzahl bearbeiten", expect a lower value to enable "Aktualisieren", and add a test for lowering the count: the row count and header count drop, the Altglass count is unchanged, the result survives a reload, and 0 removes the row. Verify the spec passes

## 3. Integration

- [x] 3.1 Run `npm run build` and the e2e specs `add-bottles`, `rating-on-bottle`, and `cellar-bottle-count`; verify they pass (other known-stale specs excepted)
