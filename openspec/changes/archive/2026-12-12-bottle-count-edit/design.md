# Design

## Context

- `cellar-page.ts` renders one row per product group. The count button calls `handleBottleClick(bottleGroup[0], bottleGroup.length)`, so the dialogs only know one representative bottle and the count, not the row's bottles.
- `handleCountConfirm` calls `KellermeisterService.addBottlesOfProduct(product, cellarId, diff)`. `isCountIncrease()` only accepts values above the current count.
- Deleting bottles already exists for Altglass swipe-to-delete (`deleteBottlesFromAltglass`). It calls `bottleRepository.delete(bottle)` per bottle and clears `cachedBottles`. That method refuses non-Altglass bottles by design (spec `altglass-swipe-delete`), so it cannot be reused as is.
- The pencil icon already exists as `images/icons/pencil.svg` (used in `bottle-component.ts`).

## Goals / Non-Goals

**Goals:**
- One count-correction dialog that both increases and decreases the count.
- Deletion uses the same persistence and sync path as Altglass deletion.

**Non-Goals:**
- A confirmation step before deleting (the explicit number plus "Aktualisieren" is the confirmation).
- Undo.
- Choosing which specific bottles are removed. They are interchangeable within a row because the row is grouped by product id.

## Decisions

1. **New service method `removeBottlesOfProduct(bottles: Bottle[], cellarId: string, count: number)`.** It deletes `count` bottles from the given list, after checking that each one is in `cellarId`. The page passes the row's bottles, which avoids a second lookup. It mirrors `addBottlesOfProduct` and keeps the safety check that `deleteBottlesFromAltglass` has (refuse bottles outside the expected cellar). Rejected alternative: relaxing `deleteBottlesFromAltglass`. That spec explicitly requires it to refuse non-Altglass bottles.
2. **Pass the row's bottles to the dialogs.** Change `handleBottleClick(bottle, count)` to keep the whole `bottleGroup` (`ratingBottles`/`countBottles`). The count is `bottles.length`. The rating dialog still uses `bottles[0]` for the name and for disposing to Altglass.
3. **Which bottles go.** Delete from the end of the row's array. Bottles in one row share the product, and bottles in a regular cellar carry no rating or disposal date, so the choice is not observable.
4. **Validation `isCountChange()`** replaces `isCountIncrease()`: a whole number ≥ 0 and ≠ current. The confirm handler branches on the sign of the difference. The input's `min` changes from the current count to `0`.
5. **Button.** Swap `plusIcon` for `pencilIcon` and rename the label to "Anzahl bearbeiten". Rename the CSS class `.rating-add` to `.rating-edit`. The existing stroke styling applies to the pencil SVG, so check that its paths use stroke and not fill.

## Risks / Trade-offs

- [Accidental deletion by typing a low number] → Deleting needs an explicit number change plus "Aktualisieren". The bottles of other cellars and the product are untouched. Accepted, no confirmation dialog.
- [Deleting many bottles sequentially is slow] → Counts are small (usually < 12). Use sequential `delete` like the Altglass path. Revisit if the repository gains `deleteAll`.
- [Existing e2e `add-bottles.spec.ts` asserts that a lower value is disabled and uses "Flaschen hinzufügen"] → Update it in the same task group as the UI change.
