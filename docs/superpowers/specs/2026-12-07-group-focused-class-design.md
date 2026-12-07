# Gather all windows like the focused one into a stack

## Intent

The user wants a shortcut that gathers every tiled window of the same class as
the focused window into a stack on the current desktop. It is the single-class
variant of "group all tiled windows" (task 4): the class is chosen by
`resourceClass` of the focused window instead of scanning all classes.

This is task 5 of the stack rework.

## Goals

- Add a key binding, unassigned by default, that gathers all tiled windows of
  the focused window's class into the focused window's column.
- Work regardless of `stackColumnsByDefault` and `groupSameClass`, and ignore
  the current stacked state.
- Move the gathered windows to the bottom of the focused window's column in
  desktop scan order (left to right, top to bottom); remove columns that became
  empty; force the target column into stacked mode.
- Keep focus on the focused window after the command.
- Do nothing when the focused window is not tiled, when its `resourceClass` is
  empty, or when no other tiled window shares the class.

## Non-goals

- No floating windows and no windows on other desktops or activities.
- No new setting.
- No keyboard shortcut assigned by default.
- No column creation or width changes.
- No up-front confirmation when the class has a single window.

## Anti-goals

- Moving a window out of the focused column and back, changing its position
  inside the column for no reason.
- Touching columns of other classes.
- Leaving empty columns behind.

## Constraints

- Operates on the current desktop grid; requires a tiled focused window.
- Reuse `Window.moveToColumn` and the existing `Column.setStacked` from task 4.
- Covered by flow tests.

## Approaches

1. **Gather into the focused window's column** (chosen). The user points at the
   window whose class matters and asks for "windows like this one"; the result
   is anchored at the place the user is looking at.
2. **Gather into the first occurrence column** (rejected). The result would not
   depend on the user's focus, so the command would behave like the task 4
   command restricted to one class, with a surprising target column.

## Design

### Action

- `src/lib/keyBindings/definition.ts`: add
  `{ name: "windows-group-focused-class", description: "Gather all tiled windows of the focused window's class into a stack on the current desktop", action: () => world.doIfTiledFocused(actions.windowsGroupFocusedClass) }`.
  No `defaultKeySequence`.
- `src/lib/keyBindings/Actions.ts`:
  `windowsGroupFocusedClass(cm, dm, window, column, grid)`:
  - read the normalized `resourceClass` of `window.client.kwinClient`;
  - return if it is empty;
  - call `grid.gatherClassIntoColumn(resourceClass, column, window)`.

### Algorithm (`Grid.gatherClassIntoColumn`)

1. Collect the tiled windows of the class in desktop scan order (columns left
   to right, windows top to bottom), excluding the focused window.
2. For each collected window, skip it if it is already in the target column;
   otherwise `window.moveToColumn(targetColumn, true, FocusPassing.Type.None)`.
   The `skip if already there` check is what prevents the focused window (and
   any other same-class window already in the column) from being reordered.
3. `targetColumn.setStacked(true)`.
4. `desktop.onLayoutChanged()`. Focus is unchanged, so the existing focus path
   keeps the focused column in view.

This shares the move mechanics with task 4; task 4 is free to implement
`Grid.groupSameClassWindows` by calling this method once per class.

### User-visible behavior

- Firefox focused, two more Firefox windows elsewhere and one Terminal column:
  all three Firefox windows end up in the focused column, stacked, in scan
  order; the Terminal column stays.
- Focused window is the only window of its class: no change.
- Focused window is floating: no change.
- Focused window already in a stacked same-class column with others: order is
  unchanged, column stays stacked.

### Tests

Add a flow test `src/tests/flows/groupFocusedClass.ts` covering:

- gathering two same-class windows from other columns into the focused column,
  leaving other-class columns intact and emptying nothing needed;
- scan order of gathered windows (left column before right column, top before
  bottom);
- focused window already in a stacked multi-class column: the gathered windows
  are appended below;
- same-class windows already in the target column: positions unchanged;
- floating focused window: no-op;
- empty class: no-op;
- single same-class window: no-op;
- works with the grouping settings off.

## What is left to the builder

- Whether `gatherClassIntoColumn` also serves task 4's per-class moves or stays
  a separate method.
- Exact flow-test assertions for column order.
- Documentation wording.