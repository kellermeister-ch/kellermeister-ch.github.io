# Design

## Context

The search overlay markup and `.search-*` styles are duplicated in four pages (`search-page.ts`, `cellar-page.ts`, `cellarwork-page.ts`, `order-page.ts`). Each page has its own shadow root, so a style has to come from the page's own styles, from `BaseComponent.styles`, or from a component with its own shadow root.

## Goals / Non-Goals

**Goals:**
- One source for the hint text and its styling.

**Non-Goals:**
- Merging the four overlays into one component (separate refactor).
- Mentioning `ml <size>` (bottle-size query). It is deliberately left out to keep the hint short, and can be added later by editing the shared text.
- Making the examples clickable.

## Decisions

1. **Small Lit component `<search-syntax-hint>`** in `components/search-syntax-hint.ts`, with its own shadow-DOM styles. Each overlay renders it right after the `<input>` inside `.search-container`. Rejected alternatives: a shared `html` template function plus a CSS class in `BaseComponent` (it spreads the styles across two places), or copying the markup into each page (four copies of the text).
2. **Styling:** `display: block`, `margin-top: 8px`, `font-size: 12px`, colour `var(--km-text-muted, #8A8278)`, the app font. The quoted examples are wrapped in `<code>`-like spans in the app font with medium weight, so they stand out without a monospace font. This text is not a form control, so the 16px iOS-zoom minimum does not apply.
3. **Accessibility:** `aria-describedby` cannot point into another shadow root. Instead, export `SEARCH_SYNTAX_HINT` as a string constant from the component module, and use it both for the rendered text and for each search input's `aria-description`. Screen readers then announce the hint when the input gets focus.

## Risks / Trade-offs

- [The hint gets out of date when the query syntax changes] → The text sits next to a comment pointing to `ProductFilter` (`parseBis`/`parseTop`).
- [The overlay gets slightly taller] → It is a single line of 12px text, which fits at 375px width. Verify visually.
