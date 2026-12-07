# Manual grouping of same-class windows into stacks

## Intent

The automatic grouping setting only affects windows as they become tiled, so
windows that are already open cannot be grouped. The user wants a shortcut that
scans all tiled windows on the current desktop and gathers windows of the same
class into stacks, independently of the settings.

This is task 4 of the stack rework, added while reviewing the task 2 design.

## Goals

- Add a key binding, unassigned by default, that groups same-class tiled
  windows on the current desktop into stacks.
- Work regardless of `stackColumnsByDefault` and `groupSameClass`.
- For each class with two or more tiled windows: keep the first window's
  column (the leftmost column containing the class, windows scanned top to
  bottom within a column), move every other window of that class to the bottom
  of that column, and remove columns that became empty.
- Force the resulting column into stacked mode, even if the user unstacked it
  with Meta+X.
- Ignore the current stacked state when deciding what to group.
- Singleton classes are left alone.

## Non-goals

- No floating windows; only tiled windows on the current desktop take part.
- No grouping across desktops or activities.
- No new setting and no interaction with the automatic grouping setting.
- No keyboard shortcut assigned by default.
- No column creation: grouping only moves windows between existing columns.

## Anti-goals

- Leaving duplicate columns of one class after the command.
- Splitting a multi-class column in a way that creates empty columns with no
  windows.
- Changing the relative order of columns that survive.
- Grouping windows with an empty `resourceClass`.

## Constraints

- The command must not depend on the focused window being tiled; it operates on
  the current desktop grid.
- `Window.moveToColumn` already handles focus, width constraints, and column
  destruction; reuse it instead of manipulating the linked lists directly.
- The action must be covered by flow tests, including the no-op cases.

## Approaches

1. **Group within each column only** (rejected). Three Firefox windows in three
   columns would stay in three columns, which contradicts "scan all tiled
   windows and group them".
2. **Gather each class into the column of its first occurrence, left to right**
   (chosen). Deterministic, preserves the surviving column order, and reuses
   existing move/remove logic. The first occurrence is the leftmost column that
   contains the class, so every other window of that class is to the right.
3. **Gather into the last focused same-class column** (rejected). It makes the
   result depend on focus history, and a column can move while the command
   runs; the leftmost rule is easier to predict and test.

## Design

### Action

- `src/lib/keyBindings/definition.ts`: add
  `{ name: "windows-group-same-class", description: "Group tiled windows of the same class into stacks on the current desktop", action: () => world.do(actions.windowsGroupSameClass) }`.
  No `defaultKeySequence`; the user binds it in KDE System Settings.
- `src/lib/keyBindings/Actions.ts`: `windowsGroupSameClass(cm, dm)` resolves
  the current desktop and delegates to the grid. No focused window required.

### Algorithm (`Grid.groupSameClassWindows`)

1. Snapshot the windows in desktop order: columns left to right, windows top to
   bottom within each column.
2. Group the snapshot by normalized `resourceClass` (trimmed, lower case).
   Skip empty classes. Keep only groups with two or more windows.
3. Process groups in order of their first occurrence in the snapshot:
   - target column = the column of the group's first window;
   - for every other window in the group, in snapshot order, call
     `window.moveToColumn(targetColumn, true, FocusPassing.Type.None)`;
   - call `targetColumn.setStacked(true)`.
4. Columns that lost their last window are destroyed by `onWindowRemoved` with
   `FocusPassing.Type.None`, exactly as when the user moves a window manually.
5. Finish with `desktop.onLayoutChanged()`. Focus stays on the focused window;
   if it moved, the existing focus path scrolls its new column into view.

`Column` gains `isStacked()` and `setStacked(stacked: boolean)` for the target
column. No changes to how stacking is stored or arranged.

### User-visible behavior

- Run on a desktop with Firefox, Terminal, Firefox, Firefox: the three Firefox
  windows end up in the first Firefox column, in left-to-right order, stacked;
  the Terminal column survives in place.
- Run with nothing to group: no visible change.
- Run on an already stacked single-class column: the column stays stacked, the
  order is unchanged.
- Run after the user unstacked a column: the column becomes stacked again.
- The command never floats or untiles a window.

### Tests

Add a flow test `src/tests/flows/groupSameClassAction.ts` covering:

- three same-class windows spread over three columns plus another class:
  one stacked class column, the other column intact, emptied columns gone;
- order of the gathered windows follows the desktop scan order;
- a multi-class column: the other class stays, the gathered class members join
  the first occurrence;
- an already stacked column is left in the same order and stays stacked;
- a manually unstacked column becomes stacked;
- empty `resourceClass` windows are not grouped;
- the command is a no-op with fewer than two same-class windows;
- the command works with both grouping settings off.

## What is left to the builder

- Whether `groupSameClassWindows` lives on `Grid` or `Desktop`; `Grid` owns the
  columns.
- Exact assertion helpers for column order and emptiness in the flow test.
- README/key-binding documentation wording.