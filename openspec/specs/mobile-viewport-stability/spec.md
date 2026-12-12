# mobile-viewport-stability Specification

## Purpose

Keeps the app's layout stable on touch devices (especially iOS Safari and the installed PWA). Focusing inputs and opening or closing dialogs must not leave the page zoomed or panned, and must not push the fixed header and footer toolbar out of the viewport.

## Requirements

### Requirement: Form inputs do not trigger focus zoom
Every text-entry form control in the app (text, search, number, email, url, password inputs, select and textarea) SHALL render with a computed font size of at least 16px. iOS Safari then does not automatically zoom the page when the control receives focus.

#### Scenario: Search dialog input focused on iOS
- **WHEN** the user opens the search dialog on an iPhone and the search input receives focus automatically
- **THEN** the page zoom level stays at 1 (no automatic zoom-in)

#### Scenario: Dialog and inline-edit inputs focused on iOS
- **WHEN** the user focuses an input in any dialog or inline editor (cellar dialog, photo-capture details, profile fields, product inline edit) on an iPhone
- **THEN** the page zoom level stays at 1

### Requirement: Fixed toolbars stay in the viewport after a dialog closes
After a dialog that contains a focused input is closed, the fixed header and footer toolbar SHALL be fully visible in the viewport at their normal positions, without the user having to zoom or scroll.

#### Scenario: Closing the search dialog on iOS
- **WHEN** the user opens the search dialog on an iPhone, optionally types a query, and closes the dialog (tap outside, Escape, or toggle button)
- **THEN** the footer toolbar is fully visible at the bottom of the viewport and the header at the top

### Requirement: User zoom remains available
The app SHALL NOT disable user-initiated pinch-zoom to prevent layout problems.

#### Scenario: Pinch-zoom on iOS
- **WHEN** the user pinch-zooms on any page on an iPhone
- **THEN** the page zooms
