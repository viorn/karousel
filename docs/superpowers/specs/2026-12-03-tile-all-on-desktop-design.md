# Tile all windows on the current desktop

## Intent

Karousel tiles new windows automatically, but a desktop can accumulate floating
windows: `floatingByDefault` leaves every new window floating until it is tiled
manually, `Meta+Space` floats a single window, and float rules do the same.
Bringing such a desktop back into the layout currently means pressing
`Meta+Space` once per window. The user wants one shortcut that tiles everything
on the active desktop, mirroring `Meta+Space` but for all windows at once.

## Goals

- New key binding `windows-tile-all`, default sequence `Meta+Shift+Space`
  (verified free in the user's `kglobalshortcutsrc`).
- One action: every floating window of the current desktop and activity becomes
  tiled in the current grid.
- One-way action, not a toggle: it never floats anything.
- Windows stay where Karousel would place a newly opened window: in the last
  focused column (or the last column when there is none).

## Non-goals

- No "float all" counterpart.
- No confirmation, notification or undo.
- No change to window rules, config schema or settings UI.

## Anti-goals

- Must not touch windows on other virtual desktops or activities.
- Must not un-minimize, un-fullscreen or re-arrange pinned/dialog windows as a
  side effect.
- Must not restart or re-create existing tiled windows.

## Constraints

- Declarative KWin scripts have no menu entries; the shortcut is the only
  trigger, as with the existing bindings.
- Float rules are not re-evaluated by the action: an explicit request wins. A
  caption-scoped float rule may float the window again on a later caption
  change; that is existing behavior.
- Configuration changes (and new default shortcuts) need a script restart, as
  the settings dialog already says.

## Approaches

1. **`ClientManager` method iterating its client map** (chosen). The manager
   already owns the `KwinClient → ClientWrapper` map and the state machine, so
   the selection rules live next to `toggleFloatingClient`, which does the same
   state transition for one window. The action is one line in `Actions`.
2. **Iterate `Workspace.windows` in `Actions`** and call
   `ClientManager.toggleFloatingClient` per window. Rejected: it must guess
   which windows the manager tracks, and `toggleFloatingClient` would also float
   already tiled windows, so a filter by state is needed anyway — in the wrong
   layer.
3. **Re-run `WindowRuleEnforcer` decisions over all windows.** Rejected: the
   user asked for a manual "tile everything" command, not for a re-evaluation
   that would skip windows under float rules.

## Design

- `src/lib/world/ClientManager.ts`: new method
  `tileAllFloatingOnCurrentDesktop()`. It resolves the current `Desktop` via
  `desktopManager.getCurrentDesktop()` (no-op when undefined) and, for each
  client in `clientMap`:
  - requires state `ClientState.Floating` (so pinned, tiled, docked and
    minimized-tiled windows are skipped),
  - skips transients (`client.transientFor !== null`) and
    `!Clients.canTileEver(kwinClient)`,
  - skips minimized, fullscreen and `Clients.isFullScreenGeometry` windows,
  - skips windows not on the current virtual desktop
    (`Clients.isOnVirtualDesktop`) or on another activity,
  - calls `Clients.makeTileable` and sets `ClientState.Tiled` with
    `FocusPassing.Type.None`, exactly like `toggleFloatingClient` does.
- `src/lib/keyBindings/Actions.ts`: new `windowsTileAll` action calling that
  method.
- `src/lib/keyBindings/definition.ts`: binding entry right after
  `window-toggle-floating`, so the pair is adjacent in System Settings.
- `src/tests/flows/tileAllWindows.ts`: flow test with
  `floatingByDefault = true` covering: a floating window tiles, a second
  floating window tiles, a transient dialog stays floating, a window on another
  desktop stays floating.
- `README.md`: one row in the key-bindings table
  (`Meta+Shift+Space` → `Tile all floating windows on the current desktop`).

## Left to the builder

Exact method name and iteration order (client creation order) are free; the
key-binding name, the shortcut and the selection rules above are fixed.
