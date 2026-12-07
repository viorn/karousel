# Cycle focus inside the active stack

## Intent

With `stackColumnsByDefault` on, a column often holds several windows shown as a
cascade. Reaching a specific one means either `focus-up`/`focus-down` (which
leaves the column once you hit its edge) or clicking a thin sliver. The user
wants an Alt+Tab-like shortcut that flips through the windows of the focused
stack without leaving it.

## Goals

- Two new bindings: `focus-stack-next` on `Meta+Tab` and `focus-stack-previous`
  on `Meta+Shift+Tab`.
- Only act when the focused window's column is stacked and holds at least two
  windows; otherwise do nothing.
- Step through the column in top-to-bottom order and wrap around: after the last
  window comes the first, and before the first comes the last.
- The newly focused window becomes the front card of the cascade through the
  existing focus path (`Column.onWindowFocused`), so the stack visibly flips.

## Non-goals

- No crossing into neighbouring columns.
- No MRU ("last two windows") semantics, no hold-to-cycle overlay, no thumbnail
  switcher.
- No cycling in non-stacked (split-height) columns.
- No new setting.

## Anti-goals

- Changing column width, column order, or the order of windows inside the
  column.
- Taking focus away from a floating window or moving focus off the stack.
- Doing anything surprising when the stack has a single window.

## Constraints

- Runs through the existing `world.doIfTiledFocused` wrapper, so it requires a
  tiled focused window.
- `Meta+Tab` and `Meta+Shift+Tab` are free on a stock Plasma 6 setup; KDE binds
  only `Alt+Tab` / `Alt+Shift+Tab` to Walk Through Windows.
- The column already exposes the order (`getAboveWindow`, `getBelowWindow`,
  `getFirstWindow`, `getLastWindow`) and the stacked state (`isStacked`).

## Approaches

1. **Reuse `focus-next` / `focus-previous`** (rejected). At the column edge they
   jump into the neighbouring column and never wrap, which is exactly what the
   user does not want.
2. **New actions that step in column order with wrap** (chosen). Smallest
   change, fully predictable, and the front card follows from the focus path
   that already exists.
3. **Per-column MRU history** (rejected). Closer to real Alt+Tab, but needs
   extra state, cleanup on window removal, and tests for a nuance the user did
   not ask for.

## Design

- `Actions.focusStackNext(window, column)`: return unless `column.isStacked()`
  and `column.getWindowCount() >= 2`; then focus
  `column.getBelowWindow(window) ?? column.getFirstWindow()`.
- `Actions.focusStackPrevious(window, column)`: same guard; focus
  `column.getAboveWindow(window) ?? column.getLastWindow()`.
- `src/lib/keyBindings/definition.ts`: two entries wired with
  `world.doIfTiledFocused`, `Meta+Tab` and `Meta+Shift+Tab`.
- `README.md`: add both keys to the key bindings table.
- Flow test `src/tests/flows/stackCycle.ts`:
  - forward cycling visits every window and wraps;
  - backward cycling mirrors it;
  - a single-window stack is a no-op;
  - a non-stacked multi-window column is a no-op;
  - focus never leaves the column;
  - the focused window ends up as the front card of the cascade;
  - a floating focused window is a no-op.

## What is left to the builder

- Exact names of the two actions and bindings.
- Exact geometry assertions for "front card of the cascade".
- Wording of the README row.
