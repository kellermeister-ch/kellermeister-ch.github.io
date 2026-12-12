# Proposal

## Why

The text filter already supports special queries for the drinking window (`bis <year>`), the bottle size (`ml <size>`) and the rating (`top <N>`). Users also want to find bottles in a price band, for example a wine between 20 and 35 for a dinner, which is not possible today.

## What Changes

- A new special query `<NUMBER> - <NUMBER>` (e.g. `20 - 35`) in the search input selects products whose bottle price lies between the two numbers, both limits included.
- Spaces around the `-` are optional (`20-35`). Decimal prices are accepted with `.` or `,` (`19.50 - 30`). If the first number is greater than the second, the limits are swapped.
- The currency is ignored. Products without a price do not match.
- Like the other special queries, a price-range query does not search the regular text fields. It works in every place that uses the shared text filter (search, cellar, cellarwork and order pages), and it is kept in the URL like any other text filter.
- The search hint below every search input gets a third example: `"bis 2026" für Trinkfenster, "top 3" für Rating, "20-30" für Preis`.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `product-text-filter`: adds the price-range query, adds it to the list of special queries that are excluded from the plain-text match, and extends the search hint text with the price example.

## Impact

- `src/domain/Product/ProductFilter.ts`: new parser and branch in `filterProduct`.
- `src/domain/Product/ProductFilter.test.ts`: unit tests.
- `src/infrastructure/web/components/search-syntax-hint.ts` and `e2e/specs/search-syntax-hint.spec.ts`: hint text extended.
- No data or dependency changes.
