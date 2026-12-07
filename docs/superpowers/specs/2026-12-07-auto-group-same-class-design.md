# Auto-group windows of the same class into a stack

## Intent

Karousel opens every new tiled window in a column of its own. With stacked
columns enabled, the user still has to move a new window of the same
application into the existing column by hand. The user wants new windows to
join a stack of windows of the same class automatically.

This is task 2 of the stack rework. Task 1 ("stack columns by default") already
exists upstream as `stackColumnsByDefault` and is out of scope.

## Goals

- Add a `groupSameClass` boolean setting, off by default.
- When enabled together with `stackColumnsByDefault`, a window that becomes
  tiled joins an existing stacked column containing a window of the same
  `resourceClass` instead of opening a new column.
- Covered transitions: a new window opens tiled, a floating window is tiled
  manually, and "Tile all floating windows on the current desktop".
- Prefer the last focused matching column; otherwise the rightmost matching
  column.
- Expose the setting as a checkbox in the Behavior tab of the Karousel
  settings, right after "Stack columns by default".
- Document the setting in the fork section of the README.

## Non-goals

- No live regrouping of already tiled windows when the setting is turned on.
- No grouping when a tiled window is moved to another desktop; that path keeps
  opening a fresh column.
- No grouping by caption, resource name, regular expressions, or window rules;
  only an exact, case-insensitive `resourceClass` match.
- No dynamic greying-out of the checkbox. The generic KWin settings module
  cannot enable or disable one checkbox from another; the dependency is stated
  in the tooltip instead.
- No grouping into a column the user unstacked with Meta+X.

## Anti-goals

- Grouping when `stackColumnsByDefault` is off: the windows would split
  vertically instead of stacking, which is not what the setting promises.
- Grouping windows with an empty `resourceClass`: unrelated windows (splash
  screens, helpers) would end up in one column.
- Creating a second column of an application while a stacked column of that
  application is available.

## Constraints

- Configuration changes require a script restart; no live re-evaluation.
- The setting is gated in behavior by both flags, not only in the UI.
- Generated files `package/contents/code/main.js` and
  `package/contents/config/main.xml` stay out of git; `make build` regenerates
  them.
- Tests run through the existing node/QML mock harness (`make test`).

## Approaches

1. **Join the last focused column only, when it matches** (rejected).
   Simplest, but when the same application already has a column elsewhere the
   user gets a duplicate column. It breaks the main promise of the setting.
2. **Search the grid: last focused matching column first, then rightmost
   matching column** (chosen). Handles the common "another window of the app I
   am using" case and the "app already has a column somewhere" case without
   tracking extra focus history. Scan order is deterministic and testable.
3. **Always join the rightmost matching column** (rejected). Ignores the
   current context: a new window of the app in front of the user would jump to
   a column somewhere else in the grid.
4. **Window-rule based grouping** (rejected). More expressive, but the user
   asked for class-based grouping and a settings checkbox; rule syntax would
   add a second configuration surface for no requested behavior.

## Design

### Setting

- `src/lib/config/definition.ts`: add
  `{ name: "groupSameClass", type: "Bool", default: false }` right after
  `stackColumnsByDefault`.
- `src/lib/config/config.ts`: add `groupSameClass: boolean`.
- `src/lib/layout/LayoutConfig.ts`: add `groupSameClass: boolean`.
- `src/lib/world/World.ts`: pass `config.groupSameClass` into the layout
  config.
- `package/contents/ui/config.ui`: add `kcfg_groupSameClass` checkbox right
  after `kcfg_stackColumnsByDefault`:
  text "Group windows of the same class into stacks", tooltip "New tiled
  windows join a stacked column of the same class. Only works together with
  'Stack columns by default'."

The generic settings module does not support disabling one checkbox from
another, so the dependency lives in the tooltip and in the behavior gate.

### Matching

- Exact `resourceClass`, trimmed and compared case-insensitively.
- An empty (or whitespace-only) `resourceClass` never matches.
- Only columns that are currently stacked are eligible. A column that the user
  unstacked with Meta+X is left alone; the new window gets its own column.

### Placement

- `Column`: expose `isStacked()` and `hasWindowOfClass(resourceClass: string)`
  (checks the kwin client's current `resourceClass`).
- `Grid`: add `getStackColumnForClass(resourceClass: string): Column | null`:
  1. if `getLastFocusedColumn()` is stacked and contains the class, return it;
  2. otherwise scan columns from right to left and return the first stacked
     column containing the class;
  3. otherwise return `null`.
- `ClientState.Tiled` constructor:
  - when both `stackColumnsByDefault` and `groupSameClass` are on, ask the grid
    for a target column and use it when found;
  - otherwise, and as the fallback, create a column exactly as today.
  The window is appended at the bottom of the target column, so the existing
  `onWindowAdded` focus/height/width handling is reused unchanged.
- `Tiled.moveWindowToGrid` is unchanged (non-goal): desktop moves still create
  a fresh column.

### User-visible behavior

- With stack by default off, or auto-group off, nothing changes.
- With both on: the first window of a class opens in its own column. The next
  window of that class joins the column as the new bottom window and takes
  focus; the column scrolls into view through the existing focus path.
- Meta+X still unstacks the column. New same-class windows then open in their
  own column until the user stacks the column again.

### Tests

Add a flow test `src/tests/flows/groupSameClass.ts` covering:

- both flags on and the same class: one column with two windows, laid out
  stacked (assert the stacked geometry);
- both flags on and different classes: two columns;
- `groupSameClass` on but `stackColumnsByDefault` off: two columns, grouped
  nothing;
- empty `resourceClass`: two columns;
- an unstacked same-class column: the new window gets a new column;
- a floating same-class window tiled manually joins the stacked column;
- two matching columns: the last focused one wins, and when the last focused
  column does not match, the rightmost matching one wins.

## What is left to the builder

- Exact names/labels of the checkbox and config key are settled above; wording
  of the README note is not.
- Whether to factor the column lookup into `Grid` or `Desktop`; `Grid` is the
  natural owner of columns.
- Test helper usage and assertion details.