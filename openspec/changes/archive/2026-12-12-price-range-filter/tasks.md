# Tasks

## 1. Filter

- [x] 1.1 Add `ProductFilter.parsePriceRange` (anchored regex, `.`/`,` decimals, swap reversed limits) and a price-range branch in `filterProduct` after the rating branch (inclusive bounds, no match without a price). Verify with `npm test`
- [x] 1.2 Add unit tests in `src/domain/Product/ProductFilter.test.ts` covering every scenario in the delta spec: inside the range, inclusive limits, whitespace/decimal variants, no regular-field match, currency ignored, missing price, reversed limits, and look-alike texts (`20 -`, `- 35`, `20 - 35 rot`, `20 bis 35`, `2020-2025 Merlot`) treated as plain text. Verify `npm test` passes

## 2. Search hint

- [x] 2.1 Add `"20-30" für Preis` to `SEARCH_SYNTAX_HINT` and the rendered hint in `components/search-syntax-hint.ts`, and update the expected text in `e2e/specs/search-syntax-hint.spec.ts`. Verify the e2e spec passes and check the screenshot at 375px width

## 3. Integration

- [x] 3.1 Run `npm run build`, then check in the running app that entering `20 - 35` on the search page lists only bottles priced 20–35 and that the filter survives a reload (URL `text` param). Verify by observation
