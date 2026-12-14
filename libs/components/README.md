# components

Originium Holographic UI kit for Angular 21+, extracted from the Essence map view language.

## Installation

### From source (workspace)

The UI kit lives in `libs/components` within the Nx workspace. To use it in another app in the same workspace:

1. **Add the theme to your app's styles:**
   ```json
   "styles": ["libs/components/src/lib/ui-kit/theme.css", "apps/your-app/src/styles.css"]
   ```

2. **Import components in your app:**
   ```ts
   import { EfButton, EfPanel, EfTable } from 'artesgo-efui';
   ```

3. **Add the library to your app's dependencies** (if using a separate app):
   ```bash
   npm install artesgo-efui
   ```

### Build and publish

To build the UI kit as a distributable package:

```bash
cd libs/components
npm run build
```

This creates a distributable package in `dist/libs/components`.

To publish to npm:

```bash
npm run publish
```

This builds the package and publishes it to the npm registry.

### From npm (external project)

If the package is published to npm:

```bash
npm install artesgo-efui
```

Then import the theme and components:

```ts
// In your app's angular.json or styles array
"styles": ["node_modules/artesgo-efui/theme.css", "src/styles.css"]

// In your component
import { EfButton, EfPanel } from 'artesgo-efui';
```

## Setup

Load the shared theme once, before application styles:

```json
"styles": ["libs/components/src/lib/ui-kit/theme.css", "apps/shop/src/styles.css"]
```

The theme ships the design tokens (`--surface`, `--originium`, `--holo`, fonts, cut corners) and the global
tooltip primitive. Components are standalone; import the ones you need.

```ts
import { EfButton, EfPanel, EfTable } from 'artesgo-efui';
```

## Components

| Selector | Purpose |
| --- | --- |
| `ef-button` | Variants (primary/secondary/ghost/danger), sizes, loading, block |
| `ef-badge` | Mono status tags with tone and solid variants |
| `ef-chip` | Selectable lock chip with two-way `selected` |
| `ef-panel` | Angular-cut surface with holo top edge and action/footer slots |
| `ef-input` | Labelled field with hint, error, required and disabled states |
| `ef-select` | Labelled option list with placeholder and validation states |
| `ef-checkbox` | Custom angular checkbox with label and hint |
| `ef-switch` | Track/thumb toggle with `role="switch"` |
| `ef-stepper` | Bounded numeric stepper for owned counts |
| `ef-tabs` | Mono tab bar with disabled tabs and `active` model |
| `ef-table` | Column/row table with row-click output and empty state |
| `ef-search` | Search field with typeahead options and clear action |
| `ef-alert` | Inline notices with tone and dismissible state |
| `ef-progress` | Clamped progress bar with label and tone |
| `ef-skeleton` | Shimmer placeholders in line/block/circle variants |
| `ef-empty` | Empty state with title, message and projected action |
| `ef-stat` | Metric readout with trend delta and hint |
| `ef-dialog` | Modal with backdrop/Escape close, sizes and footer slot |
| `ef-divider` | Horizontal or vertical hairline with optional label |
| `[efTooltip]` | Attribute directive using the global tooltip primitive |

## Showcase

The full kit is demonstrated at `/ui/kit` in the shop app. Run `nx serve shop`.

## Running unit tests

Run `nx test artesgo-efui` to execute the unit tests.
