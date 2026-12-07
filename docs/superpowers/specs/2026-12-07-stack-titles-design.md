# Stacked columns: show every window's top strip

## Intent

A stacked column cascades its windows down by `stackOffsetY` (32 px by default)
and raises the focused window. Because the windows that come after the focused
one in the list are below it in the cascade and also below it in Z-order, only
their bottom strip is visible — a useless sliver of content instead of the title
bar. The user wants the title of every window in the stack visible.

This is task 3 of the stack rework.

## Goals

- Make every window in a stacked column show its top strip (the title bar for
  server-side decorations, the top of the client area for client-side ones).
- Keep the focused window fully visible and on top.
- Keep the stack inside the tiling area.

## Non-goals

- No text rendering: Karousel is a KWin script and cannot draw over windows
  without a new QML overlay subsystem. Client-side-decorated apps (Firefox)
  show their own top strip, not a caption.
- No change to `stackOffsetX`/`stackOffsetY`, column widths, or the stack list
  order (move-up/move-down).
- No change to unstacked columns.

## Anti-goals

- Leaving a window that is neither focused nor showing its top strip.
- Moving the focused window out of view or letting the cascade leave the column.
- Reordering the windows in the column's list.

## Constraints

- KWin scripting API only: window geometry and `raise()`, no custom drawing.
- `Assert.grid` is the only layout oracle in the flow tests.

## Approaches

1. **Overlay panel with captions** (rejected). Real text for every app, but a
   new QML window, a script↔QML bridge, geometry/scroll/Z sync, and it cannot
   be covered by the node test harness.
2. **Reverse the cascade direction only** (rejected). Placing the windows
   bottom-up fixes some focus positions but a middle-focused window still covers
   the top strips of the windows after it.
3. **Put the focused window last in the visual cascade** (chosen). The cascade
   order becomes "every other window in list order, then the focused one". Each
   window is offset one step further down and raised in the same order, so each
   window covers only the bottom part of the previous one and the focused window,
   being last, is fully visible on top.

## Design

### `Column.getStackOrder()`

A private helper returns the windows of the column in visual order:

1. every window in list order except the focus taker;
2. the focus taker last, if it is in the column (it always is when non-null).

With no focus taker the list order is used unchanged.

### `Column.arrangeStacked`

Unchanged formulas; the loop runs over `getStackOrder()` instead of the raw
list, still increasing `x` by `stackOffsetX` and `y` by `stackOffsetY` per
window. The first window is at the tiling area's top-left, the last (focused)
at `top + (n-1) * stackOffsetY`.

### `Column.arrangeZ`

Raise the windows in `getStackOrder()` order. The last raised window stays on
top, so the focused window is on top without a special case.

### `Column.onWindowFocused`

When the column is stacked, ask the desktop for a re-arrange in addition to the
raise (`this.grid.desktop.forceArrange()`), because the focused window's slot in
the cascade changes. `World.do` arranges the desktop right after the focus
handler, so the new cascade is applied in the same update.

### Test oracle

`Assert.grid` reorders the expected windows of a stacked column so that
`Workspace.activeWindow` (when it is in that column) is last. This mirrors
production and keeps focus-independent expectations: the list order is the
cascade order for the background windows and the focused window is always the
bottom-most.

New test in `src/tests/flows/stacked.ts`: three windows in a stacked column,
focus the middle one, assert the focused window at the bottom slot and the other
two above it in list order.

## What is left to the builder

- Exact placement of `getStackOrder` and the doc wording.
- Whether `onWindowFocused` can avoid `forceArrange` with a column-local arrange.