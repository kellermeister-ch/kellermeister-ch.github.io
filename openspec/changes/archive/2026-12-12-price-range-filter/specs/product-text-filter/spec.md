# Spec Delta

## ADDED Requirements

### Requirement: Price-range query with "<min> - <max>"
The text filter SHALL treat an entered text of the form `<min> - <max>` as a price-range query, and match a product only if its price lies between the two numbers, both included. Whitespace around the text and around the `-` SHALL be optional. Each number SHALL be a non-negative number, optionally with a decimal part separated by `.` or `,`.

#### Scenario: Price inside the range
- **WHEN** the user enters `20 - 35` and a product's price is 28
- **THEN** the product matches the text filter

#### Scenario: Limits are inclusive
- **WHEN** the user enters `20 - 35`
- **THEN** products priced 20 and 35 match, and products priced 19.95 and 35.10 do not

#### Scenario: Whitespace and decimal variants
- **WHEN** the user enters `20-35`, `  20 -35 `, `19.50 - 35` or `19,50-35`
- **THEN** each is treated as a price-range query

#### Scenario: No regular-field match
- **WHEN** the user enters `20 - 35` and a product's name contains "20 - 35" but its price is 50
- **THEN** the product does not match the text filter

### Requirement: Price-range edge cases
In a price-range query, the currency SHALL be ignored. A product without a price SHALL NOT match. If the first number is greater than the second, the two limits SHALL be swapped.

#### Scenario: Currency ignored
- **WHEN** the user enters `20 - 35` and products priced 25 CHF and 25 EUR exist
- **THEN** both products match

#### Scenario: Product without price
- **WHEN** the user enters `0 - 1000` and a product has no price
- **THEN** that product does not match

#### Scenario: Reversed limits
- **WHEN** the user enters `35 - 20` and a product's price is 28
- **THEN** the product matches the text filter

## MODIFIED Requirements

### Requirement: Plain text search ignores the drinking window
For any entered text that is not a drinking-window query, a bottle-size query, a rating query or a price-range query, the text filter SHALL match a product only if the entered text is contained in one of its name, production date, grape variety, alcohol content, country or region, ignoring case and diacritics on both sides. The `drinkingWindowTo`, the Flaschengrösse, the ratings and the price SHALL NOT be considered.

#### Scenario: Bare year does not match by drinking window
- **WHEN** the user enters `2025` and a product's only matching attribute would be a `drinkingWindowTo` in 2024
- **THEN** the product does not match the text filter

#### Scenario: Text that only resembles the query
- **WHEN** the user enters `bis 25`, `bis 2025 rot` or `bisher`
- **THEN** the text is treated as plain text search and `drinkingWindowTo` is not considered

#### Scenario: Plain text still matches regular fields
- **WHEN** the user enters `merlot` and a product's grape variety is `Merlot`
- **THEN** the product matches the text filter

#### Scenario: Bare size does not match by bottle size
- **WHEN** the user enters `1500` and a product's only matching attribute would be a Flaschengrösse of 1500
- **THEN** the product does not match the text filter

#### Scenario: Text that only resembles the size query
- **WHEN** the user enters `ml`, `ml 1500 rot`, `1500ml` or `mlx`
- **THEN** the text is treated as plain text search and the Flaschengrösse is not considered

#### Scenario: Text that only resembles the rating query
- **WHEN** the user enters `top`, `top0`, `top4`, `top 3 rot` or `topwein`
- **THEN** the text is treated as plain text search and ratings are not considered

#### Scenario: Text without accents finds an accented name
- **WHEN** the user enters `bereche` and a product's name is `Bérêche Brut Réserve`
- **THEN** the product matches the text filter

#### Scenario: Accented text finds a name without accents
- **WHEN** the user enters `Bérêche` and a product's name is `Bereche Brut Reserve`
- **THEN** the product matches the text filter

#### Scenario: Diacritics are ignored in every searched field
- **WHEN** the user enters `rotie`, `gruner` or `osterreich` and a product's region is `Côte-Rôtie`, its grape variety is `Grüner Veltliner` or its country is `Österreich`
- **THEN** the product matches the text filter

#### Scenario: Ligatures match their spelled-out letters
- **WHEN** the user enters `coeur` and a product's name is `Cœur de Cuvée`, or the user enters `strasse` and a product's name is `Weinstraße`
- **THEN** the product matches the text filter

#### Scenario: Text that only resembles the price-range query
- **WHEN** the user enters `20 -`, `- 35`, `20 - 35 rot`, `20 bis 35` or `2020-2025 Merlot`
- **THEN** the text is treated as plain text search and the price is not considered

### Requirement: The search overlay explains the special query syntax
Every search overlay SHALL show, directly below the search input, the hint text `"bis 2026" für Trinkfenster, "top 3" für Rating, "20-30" für Preis`. The hint SHALL be visible as soon as the overlay opens and SHALL stay visible while the user types. All search overlays SHALL show the same text.

#### Scenario: Hint below the input
- **WHEN** the user opens the search overlay on the search page
- **THEN** the text `"bis 2026" für Trinkfenster, "top 3" für Rating, "20-30" für Preis` is shown below the search input

#### Scenario: Same hint in a cellar
- **WHEN** the user opens the search overlay in a cellar
- **THEN** the same hint text is shown below the search input

#### Scenario: Hint stays while typing
- **WHEN** the user types "top 3" into the search input
- **THEN** the hint is still shown
