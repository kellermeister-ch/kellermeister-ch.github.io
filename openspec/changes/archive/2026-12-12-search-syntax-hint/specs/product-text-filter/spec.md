# Spec Delta

## ADDED Requirements

### Requirement: The search overlay explains the special query syntax
Every search overlay SHALL show, directly below the search input, the hint text `"bis 2026" für Trinkfenster, "top 3" für Rating`. The hint SHALL be visible as soon as the overlay opens and SHALL stay visible while the user types. All search overlays SHALL show the same text.

#### Scenario: Hint below the input
- **WHEN** the user opens the search overlay on the search page
- **THEN** the text `"bis 2026" für Trinkfenster, "top 3" für Rating` is shown below the search input

#### Scenario: Same hint in a cellar
- **WHEN** the user opens the search overlay in a cellar
- **THEN** the same hint text is shown below the search input

#### Scenario: Hint stays while typing
- **WHEN** the user types "top 3" into the search input
- **THEN** the hint is still shown
