# Floating by Default Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `floatingByDefault` setting so new windows open floating unless a window rule explicitly tiles them.

**Architecture:** A boolean config entry is passed into `WindowRuleEnforcer`, whose `shouldTile` already decides between `ClientState.Tiled` and `ClientState.Floating` for every new window. When the flag is on, the normal-window tiling branch is skipped; explicit `tile: true` rules still win. The setting is exposed as a checkbox in the Behavior tab and documented in the README.

**Tech Stack:** TypeScript compiled with `tsc` into a KWin QML script, Qt `.ui` XML, KConfig `.xml`, `node` test runner via `run-ts.sh`.

**Spec:** `docs/superpowers/specs/2026-11-28-floating-by-default-design.md`

## Global Constraints

- `floatingByDefault` defaults to `false`.
- An explicit `"tile": true` window rule always tiles, even when `floatingByDefault` is on.
- The window-rules JSON format does not change.
- No live re-tiling when the setting changes; configuration changes require a script restart, as the settings dialog already says.
- `package/contents/code/main.js` and `package/contents/config/main.xml` are generated and git-ignored; never commit them.
- Keep user-facing strings exactly as written in the tasks below.

## Review Focus

- An explicit `tile: true` rule must still tile with the flag on — covered by the kfind flow test and the `floatingByDefault: true` kfind unit cases.
- A `tile: false` rule must still float with the flag off — covered by the plasmashell unit cases.
- Non-normal windows (transient, modal, fullscreen, popup, `pid <= -1`) must stay floating with the flag off; the existing checks must survive the edit — covered by the `tiledByDefault: false` unit case and the transient flow test. With the flag on they are skipped by the flag check itself, so they need no extra unit cases.
- Caption-based re-evaluation (JetBrains `splash` → dialog) must respect the flag, because `initClientSignalManager` and the initial decision share `shouldTile` — covered by the jetbrains unit cases.
- Windows that already exist when the script starts must be decided exactly like newly added ones. Both paths converge on the same method: `Workspace.windowAdded` calls `ClientManager.addClient`, and `World.addExistingClients` loops over `Workspace.windows` calling the same `ClientManager.addClient` (`src/lib/workspace.ts:4`, `src/lib/world/World.ts:93`). The flow test below only exercises the `windowAdded` path, because `init()` builds an empty `MockWorkspace` before constructing `World`, so `addExistingClients` sees nothing; the startup path is trusted by construction, not by a separate test.

---

### Task 1: Behavior and config plumbing

**Files:**
- Modify: `src/lib/config/definition.ts` (insert after the `untileOnDrag` entry)
- Modify: `src/lib/config/config.ts` (insert after `untileOnDrag`)
- Modify: `src/lib/rules/WindowRuleEnforcer.ts`
- Modify: `src/lib/world/ClientManager.ts:27`
- Modify: `src/tests/units/rules/WindowRuleEnforcer.ts`
- Create: `src/tests/flows/floatingByDefault.ts`

**Interfaces:**
- Consumes: existing `WindowRuleEnforcer(windowRules: WindowRule[])`, `ClientManager`'s `config: Config`, `MockKwinClient`, `MockWorkspace.createWindows`, `Assert.tiledClient`, `Assert.notTiledClient`.
- Produces: `WindowRuleEnforcer(windowRules: WindowRule[], config: WindowRuleEnforcer.Config)`; `namespace WindowRuleEnforcer { export interface Config { floatingByDefault: boolean } }`; global `Config.floatingByDefault: boolean`; config entry `floatingByDefault` of type `Bool`.

- [ ] **Step 1: Write the failing tests**

Replace the body of `src/tests/units/rules/WindowRuleEnforcer.ts` with:

```ts
tests.register("WindowRuleEnforcer", 1, () => {
    screen = new MockQmlRect(0, 0, 800, 600);
    Workspace = new MockWorkspace();

    const testCases = [
        // floatingByDefault off: upstream behavior
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "unknown", caption: "anything", shouldTile: true },
        { floatingByDefault: false, tiledByDefault: false, resourceClass: "unknown", caption: "anything", shouldTile: false },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "org.kde.plasmashell", caption: "something", shouldTile: false },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "plasmashell", caption: "something", shouldTile: false },
        { floatingByDefault: false, tiledByDefault: false, resourceClass: "org.kde.kfind", caption: "something", shouldTile: true },
        { floatingByDefault: false, tiledByDefault: false, resourceClass: "kfind", caption: "something", shouldTile: true },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "org.kde.kruler", caption: "anything", shouldTile: false },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "kruler", caption: "anything", shouldTile: false },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "zoom", caption: "something", shouldTile: true },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "zoom", caption: "zoom", shouldTile: false },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "jetbrains-idea", caption: "splash", shouldTile: false },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "jetbrains-idea", caption: "Unstash Changes", shouldTile: true },
        // floatingByDefault on: only explicit tile rules tile
        { floatingByDefault: true, tiledByDefault: true, resourceClass: "unknown", caption: "anything", shouldTile: false },
        { floatingByDefault: true, tiledByDefault: false, resourceClass: "unknown", caption: "anything", shouldTile: false },
        { floatingByDefault: true, tiledByDefault: true, resourceClass: "org.kde.kfind", caption: "something", shouldTile: true },
        { floatingByDefault: true, tiledByDefault: false, resourceClass: "kfind", caption: "something", shouldTile: true },
        { floatingByDefault: true, tiledByDefault: true, resourceClass: "org.kde.plasmashell", caption: "something", shouldTile: false },
        { floatingByDefault: true, tiledByDefault: true, resourceClass: "jetbrains-idea", caption: "splash", shouldTile: false },
        { floatingByDefault: true, tiledByDefault: true, resourceClass: "jetbrains-idea", caption: "Unstash Changes", shouldTile: true },
    ];

    for (const testCase of testCases) {
        const enforcer = new WindowRuleEnforcer(
            JSON.parse(defaultWindowRules),
            { floatingByDefault: testCase.floatingByDefault },
        );
        const kwinClient: any = createKwinClient(testCase.tiledByDefault, testCase.resourceClass, testCase.caption);
        Assert.assert(
            enforcer.shouldTile(kwinClient) === testCase.shouldTile,
            { message: "failed case: " + JSON.stringify(testCase) },
        );
    }

    function createKwinClient(normalWindow: boolean, resourceClass: string, caption: string) {
        return {
            normalWindow: normalWindow,
            transient: false,
            clientGeometry: new MockQmlRect(0, 0, 200, 200),
            managed: true,
            pid: 100,
            moveable: true,
            resizeable: true,
            popupWindow: false,
            minimized: false,
            desktops: [1],
            activities: [1],
            resourceClass: resourceClass,
            caption: caption,
        };
    }
});
```

Create `src/tests/flows/floatingByDefault.ts` with:

```ts
tests.register("Floating by default", 1, () => {
    const config = getDefaultConfig();
    config.floatingByDefault = true;
    const { workspaceMock, world } = init(config);

    const normalClient = new MockKwinClient();
    normalClient.caption = "Normal window";
    workspaceMock.createWindows(normalClient);

    const ruleTiledClient = new MockKwinClient();
    ruleTiledClient.resourceClass = "kfind";
    ruleTiledClient.caption = "Find files";
    workspaceMock.createWindows(ruleTiledClient);

    const transientClient = new MockKwinClient(new MockQmlRect(10, 10, 100, 200), normalClient);
    workspaceMock.createWindows(transientClient);

    world.do((clientManager) => {
        Assert.notTiledClient(clientManager, normalClient, { message: "A normal window must float when floatingByDefault is on" });
        Assert.tiledClient(clientManager, ruleTiledClient, { message: "A window matched by an explicit tile rule must still tile" });
        Assert.notTiledClient(clientManager, transientClient, { message: "A transient window must stay floating" });
    });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `make test PATTERN=WindowRuleEnforcer`
Expected: FAIL to compile, reporting `Expected 1 arguments, but got 2` for `new WindowRuleEnforcer(...)` (and no `Config` member on the namespace).

Run: `make test PATTERN="Floating by default"`
Expected: FAIL to compile, reporting `Property 'floatingByDefault' does not exist on type 'Config'`.

- [ ] **Step 3: Implement the setting**

In `src/lib/config/definition.ts`, after the `untileOnDrag` entry, add:

```ts
    {
        name: "floatingByDefault",
        type: "Bool",
        default: false,
    },
```

In `src/lib/config/config.ts`, after `untileOnDrag: boolean;`, add:

```ts
    floatingByDefault: boolean;
```

In `src/lib/rules/WindowRuleEnforcer.ts`:
- Add `private readonly config: WindowRuleEnforcer.Config;`
- Change the constructor to `constructor(windowRules: WindowRule[], config: WindowRuleEnforcer.Config)` and assign `this.config = config;` alongside the other assignments.
- In `shouldTile`, insert `!this.config.floatingByDefault &&` as the first condition inside the parentheses that already follow `this.preferTiling.matches(kwinClient) || (` — before `kwinClient.normalWindow`. The `preferTiling` short-circuit stays leftmost, so an explicit `tile: true` rule always wins over the flag.
- Append a merged namespace after the class:

```ts
namespace WindowRuleEnforcer {
    export interface Config {
        floatingByDefault: boolean;
    }
}
```

In `src/lib/world/ClientManager.ts:27`, pass the config:

```ts
        this.windowRuleEnforcer = new WindowRuleEnforcer(parsedWindowRules, config);
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `make test PATTERN=WindowRuleEnforcer`
Expected: PASS — `Running test WindowRuleEnforcer`, no assertion output, exit code 0.

Run: `make test PATTERN="Floating by default"`
Expected: PASS — `Running test Floating by default`, exit code 0.

- [ ] **Step 5: Run lint**

Run: `make lint`
Expected: PASS with no ESLint errors.

- [ ] **Step 6: Commit**

```bash
git add src/lib/config/definition.ts src/lib/config/config.ts \
    src/lib/rules/WindowRuleEnforcer.ts src/lib/world/ClientManager.ts \
    src/tests/units/rules/WindowRuleEnforcer.ts src/tests/flows/floatingByDefault.ts \
    docs/superpowers/specs/2026-11-28-floating-by-default-design.md \
    docs/superpowers/plans/2026-11-28-floating-by-default.md
git commit -m "feat: add floatingByDefault setting"
```

---

### Task 2: Settings UI and documentation

**Files:**
- Modify: `package/contents/ui/config.ui` (Behavior tab, after the `kcfg_untileOnDrag` item)
- Modify: `README.md` (after the "Minimum window height is respected" section)

**Interfaces:**
- Consumes: config entry `floatingByDefault` from Task 1, generated by `src/generators/config/main.ts`.
- Produces: checkbox `kcfg_floatingByDefault` bound to the setting; generated `package/contents/config/main.xml` containing the entry (not committed).

- [ ] **Step 1: Add the checkbox**

In `package/contents/ui/config.ui`, after the `kcfg_untileOnDrag` item, add:

```xml
                                        <item>
                                            <widget class="QCheckBox" name="kcfg_floatingByDefault">
                                                <property name="text">
                                                    <string>Open new windows floating by default</string>
                                                </property>
                                                <property name="toolTip">
                                                    <string>New windows stay floating unless a window rule sets tile to true</string>
                                                </property>
                                            </widget>
                                        </item>
```

- [ ] **Step 2: Document the setting**

In `README.md`, after the "Minimum window height is respected" section (before the reload note), add:

```markdown
### Floating by default

Some applications misbehave when Karousel tiles them automatically. The
`Behavior` tab has an "Open new windows floating by default" checkbox: when
enabled, a new window is tiled only if a window rule explicitly says
`"tile": true` (`kfind` and the JetBrains dialogs in the default rules still
tile). Everything else opens floating and can be tiled manually with the
toggle-floating shortcut. Configuration changes need a script restart; already
open windows are re-evaluated then too.
```

- [ ] **Step 3: Regenerate the config and verify**

Run: `make build`
Expected: PASS — lint and all tests pass, `tsc` emits `package/contents/code/main.js`, and `package/contents/config/main.xml` is regenerated.

Run: `grep -A2 'name="floatingByDefault"' package/contents/config/main.xml`
Expected:

```xml
        <entry name="floatingByDefault" type="Bool">
            <default>false</default>
        </entry>
```

- [ ] **Step 4: Commit**

```bash
git add package/contents/ui/config.ui README.md
git commit -m "feat: expose floating-by-default setting in the UI"
```

---

## Verification

- `make build` passes (lint + full test suite + build + config generation).
- `git status --short` shows no changes to generated `package/contents/code/main.js` or `package/contents/config/main.xml`.
- With the setting enabled and the script restarted, a normal window opens floating; `kfind` still tiles; Meta+Space tiles the floating window manually.
