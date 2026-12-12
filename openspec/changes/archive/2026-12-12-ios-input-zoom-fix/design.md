# Design

## Context

See proposal.md (Why) for the root cause: iOS Safari auto-zooms when a form control with a computed `font-size` below 16px gets focus.

Current state:
- `index.html` uses `<meta name="viewport" content="width=device-width, initial-scale=1.0">`, with no `maximum-scale`, so iOS may zoom on focus and does not reset the zoom afterwards.
- The search overlay is duplicated in four places: `search-page.ts`, `cellar-page.ts`, `cellarwork-page.ts`, `order-page.ts`. Each has `.search-input { font-size: 15px }` and focuses the input in `updated()` as soon as the overlay opens. So the zoom happens immediately when the dialog opens.
- Other inputs below 16px: `landing-page.ts` `.dialog-input` (14px) and select, `kellermeister-footer.ts` `.dialog-input` (15px), `profile-page.ts` inputs (12–14px), `product-component.ts` `.edit-input` (14px), and `cellar-page.ts` inline inputs (around line 196, 15px).
- Every component uses Shadow DOM. A global stylesheet cannot reach the inputs, but `BaseComponent.styles` is spread into every component's styles (`...super.styles`), so it is the shared place for a baseline rule. Component rules come after it and use class selectors, so they override a bare type selector in the base.
- Header and footer are `position: fixed` with `backdrop-filter`, and are attached to the layout viewport. When the visual viewport is zoomed or panned, they appear off-screen. This is the symptom the user sees.

## Goals / Non-Goals

**Goals:**
- No focus auto-zoom anywhere in the app on iOS.
- A guard that keeps new inputs from going below 16px.

**Non-Goals:**
- Deduplicating the four search overlays into one component (worthwhile, but a separate refactor).
- Handling the on-screen keyboard overlapping the fixed footer while an input is focused (expected iOS behaviour that resolves when the keyboard closes).
- Redesigning dialog typography beyond the font-size bump.

## Decisions

1. **Raise input font size to 16px instead of locking the viewport.**
   Alternative: `maximum-scale=1` in the viewport meta. Since iOS 10 this still allows user pinch-zoom on Safari but suppresses focus zoom. However, it is a known accessibility smell, it is flagged by Lighthouse, and its behaviour differs between WebKit versions and Android Chrome (there it really blocks zoom). Fixing the font size removes the trigger itself and works in every browser.

2. **Baseline rule in `BaseComponent` plus explicit per-component fixes.**
   Add `input, select, textarea { font-size: max(16px, 1em); }` to `BaseComponent.styles` as the default. Because class rules in components override it, also change every existing `font-size` below 16px on form-control classes to `16px`. The baseline protects new inputs. The explicit edits fix the existing ones. Using `!important` in the base would avoid per-file edits, but it hides intent and makes later intentional overrides harder, so explicit edits are preferred.

3. **Keep the visual size balanced.** Where 16px makes a compact control look heavy (profile API-key input, product inline edit), slightly reduce the vertical padding instead of going back to a smaller font.

4. **Verification with WebKit.** Desktop Chrome cannot reproduce the bug. Verify on a real iPhone (or the iOS Simulator) via the dev server on a forwarded port. In addition, add a cheap automated guard: a Playwright check that evaluates `getComputedStyle(input).fontSize` on the search input and requires a value ≥ 16px. This catches regressions without iOS.

## Risks / Trade-offs

- [Some input or select is missed] → Use `rg` for `<input|<select|<textarea` in `src/infrastructure/web` and check each one's computed font size. The baseline rule covers unstyled controls.
- [Slightly larger text changes the dialog layout] → Check each dialog visually at 375px width after the change.
- [A zoom state that already exists in the open PWA persists] → Users must pinch out or reload once after the update. No code-side mitigation is needed.
