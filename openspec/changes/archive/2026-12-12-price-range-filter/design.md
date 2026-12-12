# Design

## Context

`ProductFilter.filterProduct` handles special text queries with static parsers (`parseDrinkingWindowYear`, `parseBottleSizeMl`, `parseRatingQuery`), each a regex anchored to the whole trimmed text. The first parser that matches decides the branch, and plain-text search is the fallback. `Product.getPrice()` returns a number, or `undefined` when no price is set (Soukai `orUndefined`). The price is per bottle and comes only from the product (spec `product-price`).

## Goals / Non-Goals

**Goals:**
- Add the price-range query using the same parser-and-branch pattern as the existing special queries.

**Non-Goals:**
- Open-ended ranges (`ab 20`, `20 -`, `- 35`). These could be added later as separate syntax.
- Currency conversion or per-currency filtering.

## Decisions

1. **Parser `parsePriceRange(text): {min, max} | null`** with the regex `^(\d+(?:[.,]\d+)?)\s*-\s*(\d+(?:[.,]\d+)?)$` on the trimmed text. Replace `,` with `.` and convert with `Number`. Swap the limits if `min > max`. The regex only allows non-negative numbers, so `-5 - 10` is plain text. Leading/trailing junk (`20 - 35 rot`) is rejected by the anchors, which is consistent with the other queries.
2. **Branch order:** add it as the last special-query branch, after the rating query. The patterns don't overlap (`bis`, `ml` and `top` start with letters), so the order is only for readability.
3. **Missing price:** a product matches only if `typeof price === 'number' && !Number.isNaN(price)` and `min <= price <= max`. A price of 0 is a real price and matches a range that includes 0.
4. **Year-like ranges.** `2020 - 2025` is parsed as a price range, not a vintage search. This is accepted: plain-text search for years still works for a single year (`2020`), and the user explicitly asked for the `NUMBER - NUMBER` format.

## Risks / Trade-offs

- [Users type `2018-2020` hoping to find vintages] → They get a price filter instead, which usually returns nothing. Accepted. If it becomes an issue, the range could be limited to numbers below 1000. Revisit after use.
- [Floating-point comparison of decimals such as 19.95] → Prices are stored as numbers and compared directly. There is no arithmetic, so there is no rounding risk.
5. **Hint example `"20-30"`** is added as a third example to the shared `<search-syntax-hint>` component (and its `SEARCH_SYNTAX_HINT` constant), so all four overlays and the inputs' `aria-description` pick it up. The compact form without spaces is shown, because the parser accepts it and it is shorter. The hint may now wrap to two lines at 375px width, which is acceptable.
