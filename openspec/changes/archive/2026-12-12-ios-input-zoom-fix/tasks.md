# Tasks

## 1. Shared baseline

- [x] 1.1 Add `input, select, textarea { font-size: max(16px, 1em); }` to `BaseComponent.styles` (`src/infrastructure/web/common/base-component.ts`); verify `npm run build` passes

## 2. Search overlays

- [x] 2.1 Set `.search-input` font-size to 16px in `search-page.ts`, `cellar-page.ts`, `cellarwork-page.ts`, `order-page.ts`; verify in the browser that DevTools shows a computed font-size of 16px for the search input on each page
- [x] 2.2 Add an e2e check (Playwright, `e2e/specs/`) that opens the search dialog on the search page and asserts that `getComputedStyle(input).fontSize` is ≥ 16px; verify the test passes

## 3. Other form controls

- [x] 3.1 Raise the sub-16px input/select font sizes in `landing-page.ts` (cellar dialog `.dialog-input`, select), `kellermeister-footer.ts` (`.dialog-input` and the details dialog inputs), `profile-page.ts` (API-key and upload inputs), `product-component.ts` (`.edit-input`), and the `cellar-page.ts` inline inputs to 16px. Adjust the padding where a control gets too tall. Verify with `rg -n "<input|<select|<textarea" src/infrastructure/web` that every listed control resolves to ≥ 16px
- [x] 3.2 Visually check each affected dialog and inline editor at a 375px viewport width; verify there is no overflow or broken alignment

## 4. Integration

- [x] 4.1 Run the dev server on a forwarded port and test on a real iPhone (Safari and the installed PWA): open and close the search dialog on the search, cellar, cellarwork, and order pages. Verify there is no zoom on focus, that the footer toolbar and header stay fully in the viewport afterwards, and that pinch-zoom still works
- [x] 4.2 Verify that `npm run build` and the e2e suite pass
