# Tile All Windows on Desktop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a one-way shortcut that tiles every floating window on the current desktop and activity into the Karousel grid.

**Architecture:** A new `ClientManager.tileAllFloatingOnCurrentDesktop()` walks the manager's own client map and applies the same state transition `toggleFloatingClient` already uses for one window (`Floating` → `Tiled` in the current desktop's grid). A new `Actions.windowsTileAll` calls it, and a new key-binding entry exposes it as `karousel-windows-tile-all` on `Meta+Shift+Space`.

**Tech Stack:** TypeScript compiled with `tsc` into a KWin QML script; `node` test runner via `run-ts.sh`; KWin package installed with `kpackagetool6` (wrapped by `bin/karousel-toolbox`).

**Spec:** `docs/superpowers/specs/2026-12-03-tile-all-on-desktop-design.md`

## Global Constraints

- Key-binding name: `windows-tile-all`; shortcut id `karousel-windows-tile-all`; default sequence `Meta+Shift+Space`.
- User-facing description: `Tile all floating windows on the current desktop`.
- The action is one-way: it never floats a window.
- Only windows in state `ClientState.Floating` are candidates. Pinned, tiled, docked and tiled-minimized windows are never touched.
- Skip transients, windows that fail `Clients.canTileEver`, minimized, fullscreen, `Clients.isFullScreenGeometry`, windows on another virtual desktop and windows on another activity.
- Float window rules are not re-evaluated: the manual command wins.
- Placement matches a newly opened window: last focused column, else the last column.
- `package/contents/code/main.js` and `package/contents/config/main.xml` are generated and git-ignored; never commit them.
- The README key-binding table keeps its existing column widths: 24 chars for the shortcut, 126 chars for the action.

## Review Focus

- A pinned window must stay pinned and must not be pulled into the grid — the state check `instanceof ClientState.Floating` excludes it.
- A window on another virtual desktop or activity must stay floating — pinned by the flow test.
- A minimized floating window must not be un-minimized by the command — pinned by the flow test.
- A fullscreen window must keep fullscreen rather than be tiled — pinned by the flow test.
- Pressing the shortcut twice must not duplicate or re-create tiled windows — pinned by the second firing in the flow test.
- A dialog (transient) must not get its own column — pinned by the flow test.

---

### Task 1: Tile-all behavior and shortcut

**Files:**
- Modify: `src/lib/world/ClientManager.ts` (new method after `toggleFloatingClient`, around line 175)
- Modify: `src/lib/keyBindings/Actions.ts` (new action after `windowToggleFloating`, around line 181)
- Modify: `src/lib/keyBindings/definition.ts` (new entry after the `window-toggle-floating` entry, around line 8)
- Create: `src/tests/flows/tileAllWindows.ts`

**Interfaces:**
- Consumes: `ClientManager.clientMap: Map<KwinClient, ClientWrapper>` (private, same class), `ClientManager.world`, `ClientManager.desktopManager`, `ClientState.Floating`, `ClientState.Tiled`, `Clients.canTileEver`, `Clients.makeTileable`, `Clients.isOnVirtualDesktop`, `Clients.isFullScreenGeometry`, `FocusPassing.Type.None`, `Desktop.kwinDesktop`, `Desktop.grid`, `World.do`.
- Produces: `ClientManager.tileAllFloatingOnCurrentDesktop(): void`; `Actions.windowsTileAll(cm: ClientManager, dm: DesktopManager): void`; key binding `windows-tile-all` (`karousel-windows-tile-all`).

- [ ] **Step 1: Write the failing flow test**

Create `src/tests/flows/tileAllWindows.ts` with:

```ts
tests.register("Tile all windows on desktop", 1, () => {
    const config = getDefaultConfig();
    config.floatingByDefault = true;
    const { qtMock, workspaceMock, world } = init(config);

    const [first, second] = workspaceMock.createClients(2);

    const dialog = new MockKwinClient(new MockQmlRect(10, 10, 100, 200), first);
    workspaceMock.createWindows(dialog);

    const otherDesktopClient = new MockKwinClient();
    otherDesktopClient.desktops = [workspaceMock.desktops[1]];
    workspaceMock.createWindows(otherDesktopClient);

    const otherActivityClient = new MockKwinClient();
    otherActivityClient.activities = ["other-activity"];
    workspaceMock.createWindows(otherActivityClient);

    const minimizedClient = new MockKwinClient();
    workspaceMock.createWindows(minimizedClient);
    minimizedClient.minimized = true;

    const fullScreenClient = new MockKwinClient();
    workspaceMock.createWindows(fullScreenClient);
    fullScreenClient.fullScreen = true;

    qtMock.fireShortcut("karousel-windows-tile-all");

    world.do((clientManager) => {
        Assert.grid(config, tilingArea, 100, [[first], [second]], true);
        Assert.notTiledClient(clientManager, dialog, { message: "A transient dialog must stay floating" });
        Assert.notTiledClient(clientManager, otherDesktopClient, { message: "A window on another desktop must stay floating" });
        Assert.notTiledClient(clientManager, otherActivityClient, { message: "A window on another activity must stay floating" });
        Assert.notTiledClient(clientManager, minimizedClient, { message: "A minimized window must stay minimized and floating" });
        Assert.notTiledClient(clientManager, fullScreenClient, { message: "A fullscreen window must stay floating" });
    });

    qtMock.fireShortcut("karousel-windows-tile-all"); // must be a no-op for already tiled windows

    world.do((clientManager) => {
        Assert.grid(config, tilingArea, 100, [[first], [second]], true);
    });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `make test PATTERN="Tile all windows on desktop"`
Expected: FAIL — the runner throws on the unknown shortcut (`MockQt.fireShortcut` asserts when `karousel-windows-tile-all` is not registered).

- [ ] **Step 3: Add `ClientManager.tileAllFloatingOnCurrentDesktop()`**

In `src/lib/world/ClientManager.ts`, after `toggleFloatingClient`, add:

```ts
    public tileAllFloatingOnCurrentDesktop() {
        const desktop = this.desktopManager.getCurrentDesktop();
        if (desktop === undefined) {
            return;
        }

        for (const [kwinClient, client] of Array.from(this.clientMap.entries())) {
            if (!(client.stateManager.getState() instanceof ClientState.Floating)) {
                continue;
            }
            if (client.transientFor !== null) {
                continue;
            }
            if (!Clients.canTileEver(kwinClient)) {
                continue;
            }
            if (kwinClient.minimized || kwinClient.fullScreen || Clients.isFullScreenGeometry(kwinClient)) {
                continue;
            }
            if (!Clients.isOnVirtualDesktop(kwinClient, desktop.kwinDesktop)) {
                continue;
            }
            if (kwinClient.activities.length !== 0 && !kwinClient.activities.includes(Workspace.currentActivity)) {
                continue;
            }

            Clients.makeTileable(kwinClient);
            client.stateManager.setState(
                () => new ClientState.Tiled(this.world, client, desktop.grid),
                FocusPassing.Type.None,
            );
        }
    }
```

- [ ] **Step 4: Add the action**

In `src/lib/keyBindings/Actions.ts`, after `windowToggleFloating`, add:

```ts
    public readonly windowsTileAll = (cm: ClientManager, dm: DesktopManager) => {
        cm.tileAllFloatingOnCurrentDesktop();
    };
```

- [ ] **Step 5: Register the key binding**

In `src/lib/keyBindings/definition.ts`, after the `window-toggle-floating` entry, add:

```ts
        {
            name: "windows-tile-all",
            description: "Tile all floating windows on the current desktop",
            comment: "One-way: never floats a window",
            defaultKeySequence: "Meta+Shift+Space",
            action: () => world.do(actions.windowsTileAll),
        },
```

- [ ] **Step 6: Run the test to verify it passes**

Run: `make test PATTERN="Tile all windows on desktop"`
Expected: PASS — `Running test Tile all windows on desktop`, no assertion output, exit code 0.

- [ ] **Step 7: Run the full suite and lint**

Run: `make lint`
Expected: PASS, no ESLint errors.

Run: `make test`
Expected: PASS — 51 `Running test ...` lines plus the new one, exit code 0.

- [ ] **Step 8: Commit**

```bash
git add src/lib/world/ClientManager.ts src/lib/keyBindings/Actions.ts \
    src/lib/keyBindings/definition.ts src/tests/flows/tileAllWindows.ts \
    docs/superpowers/specs/2026-12-03-tile-all-on-desktop-design.md \
    docs/superpowers/plans/2026-12-03-tile-all-on-desktop.md
git commit -m "feat: add tile-all-windows-on-desktop shortcut"
```

---

### Task 2: Documentation and installation

**Files:**
- Modify: `README.md` (key-bindings table, right after the `Meta+Space` row)

**Interfaces:**
- Consumes: binding `karousel-windows-tile-all` from Task 1.
- Produces: installed KWin package with the binding registered; README row.

- [ ] **Step 1: Add the README row**

In `README.md`, after the `| Meta+Space               | Toggle floating ... |` row, add (keep both columns padded to 24 and 126 characters, matching the rows around it):

```markdown
| Meta+Shift+Space         | Tile all floating windows on the current desktop                                                                               |
```

- [ ] **Step 2: Verify the row width matches the table**

Run: `awk -F'|' '/^\| Meta\+Shift\+Space/ { print length($2), length($3) }' README.md`
Expected: `26 129` (two spaces around each cell plus the 24/126-char content, matching other rows).

- [ ] **Step 3: Build and install**

Run: `./bin/karousel-toolbox install -y`
Expected: `сборка (make build: lint + тесты + tsc)` passes, `пакет установлен`, `скрипт загружен в KWin (Karousel запущен)`.
Note: reloading the script breaks three-finger touchpad swipes until KWin restarts — that is a pre-existing KWin limitation the toolbox warns about.

- [ ] **Step 4: Verify the shortcut is registered**

Run: `./bin/karousel-toolbox shortcuts --all | grep windows-tile-all`
Expected: `windows-tile-all` listed with `Meta+Shift+Space`; if it shows as unassigned, it means KWin already had a different value for that action in `kglobalshortcutsrc` (none at the time of writing) — the user can set it in System Settings → Shortcuts → Karousel.

- [ ] **Step 5: Commit**

```bash
git add README.md
git commit -m "docs: document the tile-all shortcut"
```

---

## Verification

- `make build` passes (lint + full suite + tsc + config generation).
- `git status --short` shows no changes to generated `package/contents/code/main.js` or `package/contents/config/main.xml`.
- In the session: several floating windows on the desktop, press `Meta+Shift+Space` — they line up as new columns, pinned windows and dialogs stay where they are.
