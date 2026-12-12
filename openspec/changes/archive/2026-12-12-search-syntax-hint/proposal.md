# Proposal

## Why

The search overlay understands special queries, `bis <year>` for the drinking window and `top <N>` for the rating, but nothing in the UI tells the user they exist. A short hint directly below the input makes them discoverable without documentation.

## What Changes

- Every search overlay (search page, cellar page, cellarwork page, order page) shows a short hint text below the search input: `"bis 2026" für Trinkfenster, "top 3" für Rating`.
- The hint is static and stays visible while typing. It is muted, small text that does not compete with the input.
- The text lives in one shared place, so all four overlays show the same text.
- No change to how queries are parsed or matched.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `product-text-filter`: adds a requirement that the search input shows a hint for the special query syntax.

## Impact

- New small shared UI piece in `src/infrastructure/web/components/` for the hint.
- `pages/search-page.ts`, `pages/cellar-page.ts`, `pages/cellarwork-page.ts`, `pages/order-page.ts`: render the hint below `.search-input`.
- e2e: one assertion that the hint is shown in the overlay.
