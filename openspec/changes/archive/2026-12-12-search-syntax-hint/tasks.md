# Tasks

## 1. Hint component

- [x] 1.1 Create `src/infrastructure/web/components/search-syntax-hint.ts`: export the constant `SEARCH_SYNTAX_HINT` and a `<search-syntax-hint>` element that renders `"bis 2026" für Trinkfenster, "top 3" für Rating` with the examples emphasised and muted 12px styling. Verify with `npm run build`

## 2. Overlays

- [x] 2.1 Import the component in `search-page.ts`, `cellar-page.ts`, `cellarwork-page.ts` and `order-page.ts`, render `<search-syntax-hint>` directly after `.search-input` inside `.search-container`, and set the input's `aria-description` to `SEARCH_SYNTAX_HINT`. Verify with `npm run build`
- [x] 2.2 Extend `e2e/specs/ios-input-zoom.spec.ts` (it already opens the search overlay on the search page and in a cellar), or add a small spec, to assert the hint text is visible below the input in both overlays and stays visible after typing "top 3". Verify the spec passes
- [x] 2.3 Check the overlay visually at 375px width on the search page and in a cellar; verify the hint is on one or two tidy lines below the input with no overflow
