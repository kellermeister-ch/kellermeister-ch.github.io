# Proposal

## Why

On iOS (Safari and the installed PWA), opening the search dialog breaks the layout: afterwards the fixed footer toolbar is no longer placed correctly in the viewport. The cause is iOS Safari's **focus auto-zoom**: when a form control with a computed `font-size` below 16px gets focus, iOS zooms the page in so the text is legible. The search input (`.search-input`, `font-size: 15px`) is focused automatically when the dialog opens, so the page zooms in at once. iOS does not zoom back out when the dialog closes. The visual viewport stays zoomed and panned, while `position: fixed` elements (the header and the footer toolbar) stay attached to the layout viewport. So the footer is shown partly off-screen or shifted until the user pinch-zooms out. Desktop browsers never auto-zoom on focus, which is why the bug cannot be reproduced there (Chrome DevTools device emulation does not reproduce it either).

## What Changes

- All text-entry form controls (`input` of text-like types, `select`, `textarea`) are rendered with a computed font size of at least 16px, so iOS no longer auto-zooms on focus. This covers the search dialogs on the search, cellar, cellarwork, and order pages, as well as the other dialogs and inline editors that have inputs: the landing-page cellar dialog, the footer photo-capture details dialog, the profile page, and the product inline edit.
- A shared baseline rule in `BaseComponent` styles enforces the 16px minimum for form controls, so components added later get the right size by default.
- No `maximum-scale=1` / `user-scalable=no` in the viewport meta tag: that would also suppress auto-zoom, but it disables pinch-zoom, which is an accessibility regression.

## Capabilities

### New Capabilities
- `mobile-viewport-stability`: Opening and closing dialogs and focusing form inputs on touch devices must not leave the page zoomed or panned. Fixed chrome (header and footer toolbar) must stay fully inside the viewport.

### Modified Capabilities
<!-- none: the search/filter behaviour itself (product-text-filter) is unchanged -->

## Impact

- Styles only, in `src/infrastructure/web/common/base-component.ts`, `pages/search-page.ts`, `pages/cellar-page.ts`, `pages/cellarwork-page.ts`, `pages/order-page.ts`, `pages/landing-page.ts`, `pages/profile-page.ts`, `components/kellermeister-footer.ts`, `components/product-component.ts`.
- Visual: input text becomes 1–4px larger; padding may need small adjustments to keep the dialog proportions.
- No changes to data, APIs, or dependencies.
