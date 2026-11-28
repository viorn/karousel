# Floating mode by default

## Intent

Some applications misbehave when Karousel places them into the tiling layout
automatically. The user wants new windows to open floating by default, and to
tile only the windows they choose (manually or via an explicit window rule).

## Goals

- Add a `floatingByDefault` boolean setting, off by default.
- When enabled, a window is tiled only if a window rule explicitly says
  `"tile": true`; everything else opens floating.
- Expose the setting as a checkbox in the Behavior tab of the Karousel settings.
- Keep the existing window-rules format and precedence: explicit tiling rules
  win over the default.

## Non-goals

- No live re-tiling when the setting changes; Karousel already requires a script
  restart for configuration changes.
- No per-desktop or per-activity override.
- No new window-rule fields.

## Approaches

1. **Config flag checked in `WindowRuleEnforcer.shouldTile`** (chosen).
   Explicit, testable, no hidden changes to the user's rules.
2. **Synthetic `{"class": ".*", "tile": false}` rule injected when enabled.**
   Rejected: it makes the user's visible rule list behave differently from what
   it says, and is harder to explain and test.

## Design

- `src/lib/config/definition.ts`: add
  `{ name: "floatingByDefault", type: "Bool", default: false }`.
- `src/lib/config/config.ts`: add `floatingByDefault: boolean` to `Config`.
- `package/contents/config/main.xml`: regenerate with `make build`.
- `package/contents/ui/config.ui`: add checkbox `kcfg_floatingByDefault` to the
  Behavior tab, label "Open new windows floating by default", tooltip explaining
  that window rules with `"tile": true` still tile.
- `src/lib/rules/WindowRuleEnforcer.ts`: accept the flag (constructor config)
  and change `shouldTile` to:
  `preferTiling.matches(client) || (!floatingByDefault && <existing normal-window checks> && !preferFloating.matches(client))`.
  Both the initial state selection and the `captionChanged` re-evaluation go
  through this method, so both follow the setting.
- `src/lib/world/ClientManager.ts`: pass the flag when constructing the
  enforcer.
- `src/tests/units/rules/WindowRuleEnforcer.ts`: cover flag on/off, explicit
  `tile: true` winning when the flag is on, and float rules still working when
  the flag is off.
- `README.md`: one short note in the fork section.

Because `World` calls `addExistingClients()` on startup, enabling the setting
and restarting the script re-evaluates already open windows as well.
