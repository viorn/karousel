# Cycle focus inside the active stack — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `Meta+Tab` / `Meta+Shift+Tab` bindings that cycle the focus through the windows of the focused stacked column, wrapping at both ends.

**Architecture:** Two new methods on `Actions` step through the focused `Column` in list order using the existing `getBelowWindow`/`getAboveWindow` accessors, falling back to `getFirstWindow`/`getLastWindow` for the wrap. Focusing a window already re-cascades the column through `Column.onWindowFocused`, so no layout code changes. The bindings are registered like every other action in `src/lib/keyBindings/definition.ts`.

**Tech Stack:** TypeScript compiled to a KWin/QML script; tests run through `run-ts.sh` with a mocked KWin/Qt/Workspace; `make test`, `make lint`, `make build`.

**Spec:** `docs/superpowers/specs/2026-12-07-stack-cycle-shortcut-design.md`

## Global Constraints

- Communication and commit messages: the repo uses English commit messages (`fix:`, `feat:`, `docs:`); user conversation is Russian.
- Shortcut names registered in tests are prefixed with `karousel-` (`karousel-focus-stack-next`).
- Key bindings live in `src/lib/keyBindings/definition.ts`; actions in `src/lib/keyBindings/Actions.ts`; both are plain classes/functions with no new dependencies.
- Bindings must go through `world.doIfTiledFocused(...)` so floating windows and non-tiled focus are ignored.
- Do not add a config option.
- Tests are flow tests in `src/tests/flows/`, registered with `tests.register(name, priority, fn)`; all test files are concatenated, so helper names must be unique.
- `getDefaultConfig()` in `src/tests/utils/config.ts` is the test baseline (tiling on, no stacking by default); do not change it for this feature.

## Review Focus

- Focus cycling must never leave the column even when neighbouring columns exist (a wrong `getRightColumn` call would steal focus).
- Wrapping in both directions must land on the first/last window, not do nothing.
- A non-stacked column must be untouched: `focus-next` semantics must not leak in.
- A floating focused window must be ignored (it has no column).
- The newly focused window must be the last card of the cascade, i.e. `Assert.grid` with `stackedColumns` must pass after every step.

---

### Task 1: Cycle actions, bindings, and documentation

**Files:**
- Create: `src/tests/flows/stackCycle.ts`
- Modify: `src/lib/keyBindings/Actions.ts` (add two actions after `focusEnd`)
- Modify: `src/lib/keyBindings/definition.ts` (add two bindings after `focus-end`)
- Modify: `README.md` (new section in "Changes in this fork")

**Interfaces:**
- Consumes: `Column.isStacked(): boolean`, `Column.getWindowCount(): number`, `Column.getBelowWindow(window): Window | null`, `Column.getAboveWindow(window): Window | null`, `Column.getFirstWindow(): Window`, `Column.getLastWindow(): Window`, `Window.focus(): void`.
- Produces: `Actions.focusStackNext(cm, dm, window, column, grid): void`, `Actions.focusStackPrevious(cm, dm, window, column, grid): void`; shortcut names `focus-stack-next` / `focus-stack-previous`.

- [ ] **Step 1: Write the failing test**

Create `src/tests/flows/stackCycle.ts`:

```ts
tests.register("Stack cycle visits every window and wraps", 3, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    // Three windows stacked into the leftmost column, one neighbour column on the right
    const [first, second, third, neighbour] = workspaceMock.createClients(4);
    workspaceMock.activeWindow = second;
    qtMock.fireShortcut("karousel-window-move-left");
    workspaceMock.activeWindow = third;
    qtMock.fireShortcut("karousel-window-move-left");
    qtMock.fireShortcut("karousel-column-toggle-stacked");

    const grid = [[first, second, third], [neighbour]];
    Assert.grid(config, tilingArea, 100, grid, true, [0]);
    Assert.assert(workspaceMock.activeWindow === third);

    // forward: third -> first (wraps), then second, then third
    qtMock.fireShortcut("karousel-focus-stack-next");
    Assert.assert(workspaceMock.activeWindow === first, {
        message: "next must wrap from the last window to the first",
    });
    Assert.grid(config, tilingArea, 100, grid, true, [0]);

    qtMock.fireShortcut("karousel-focus-stack-next");
    Assert.assert(workspaceMock.activeWindow === second, {
        message: "next must not jump into the neighbouring column",
    });
    Assert.grid(config, tilingArea, 100, grid, true, [0]);

    qtMock.fireShortcut("karousel-focus-stack-next");
    Assert.assert(workspaceMock.activeWindow === third);
    Assert.grid(config, tilingArea, 100, grid, true, [0]);

    // backward: third -> second -> first -> third (wraps)
    qtMock.fireShortcut("karousel-focus-stack-previous");
    Assert.assert(workspaceMock.activeWindow === second);
    Assert.grid(config, tilingArea, 100, grid, true, [0]);

    qtMock.fireShortcut("karousel-focus-stack-previous");
    Assert.assert(workspaceMock.activeWindow === first);
    Assert.grid(config, tilingArea, 100, grid, true, [0]);

    qtMock.fireShortcut("karousel-focus-stack-previous");
    Assert.assert(workspaceMock.activeWindow === third, {
        message: "previous must wrap from the first window to the last",
    });
    Assert.grid(config, tilingArea, 100, grid, true, [0]);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `make test PATTERN="Stack cycle"`

Expected: the test fails; the shortcut does nothing, so `Assert.assert(workspaceMock.activeWindow === first)` reports `Active window` mismatch.

- [ ] **Step 3: Implement the actions**

In `src/lib/keyBindings/Actions.ts`, after `focusEnd`:

```ts
    public readonly focusStackNext = (cm: ClientManager, dm: DesktopManager, window: Window, column: Column) => {
        const nextWindow = column.getBelowWindow(window) ?? column.getFirstWindow();
        nextWindow.focus();
    };

    public readonly focusStackPrevious = (cm: ClientManager, dm: DesktopManager, window: Window, column: Column) => {
        const previousWindow = column.getAboveWindow(window) ?? column.getLastWindow();
        previousWindow.focus();
    };
```

No guard yet: Task 2 adds the `isStacked`/window-count check and proves it with a failing test.

- [ ] **Step 4: Register the bindings**

In `src/lib/keyBindings/definition.ts`, after the `focus-end` entry:

```ts
        {
            name: "focus-stack-next",
            description: "Focus the next window in the stack",
            comment: "Wraps from the last window to the first",
            defaultKeySequence: "Meta+Tab",
            action: () => world.doIfTiledFocused(actions.focusStackNext),
        },
        {
            name: "focus-stack-previous",
            description: "Focus the previous window in the stack",
            comment: "Wraps from the first window to the last",
            defaultKeySequence: "Meta+Shift+Tab",
            action: () => world.doIfTiledFocused(actions.focusStackPrevious),
        },
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `make test PATTERN="Stack cycle"`

Expected: PASS, exit code 0.

- [ ] **Step 6: Document the bindings**

In `README.md`, add a new subsection in "Changes in this fork", right after the "Stacked columns show every window's top strip" section:

```markdown
### Cycle focus inside a stack

`focus-stack-next` (`Meta+Tab`) and `focus-stack-previous`
(`Meta+Shift+Tab`) flip through the windows of the focused column when it is
stacked: forward goes top to bottom and wraps to the first window, backward
does the opposite. The newly focused window becomes the front card of the
cascade. In a non-stacked column, a single-window column or a floating window
the shortcuts do nothing.
```

- [ ] **Step 7: Commit**

```bash
git add src/tests/flows/stackCycle.ts src/lib/keyBindings/Actions.ts src/lib/keyBindings/definition.ts README.md
git commit -m "feat: cycle focus inside the focused stack"
```

---

### Task 2: Do nothing outside a stack

**Files:**
- Modify: `src/tests/flows/stackCycle.ts` (append two tests)
- Modify: `src/lib/keyBindings/Actions.ts` (add the guards)

**Interfaces:**
- Consumes: `Actions.focusStackNext`, `Actions.focusStackPrevious`, `karousel-focus-stack-next`, `karousel-focus-stack-previous` from Task 1.
- Produces: nothing new; the two actions keep their Task 1 signatures.

- [ ] **Step 1: Write the failing tests**

Append to `src/tests/flows/stackCycle.ts`:

```ts
tests.register("Stack cycle does nothing outside a stack", 2, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    // A non-stacked column with two windows, plus a single-window column on the right
    const [first, second, neighbour] = workspaceMock.createClients(3);
    workspaceMock.activeWindow = second;
    qtMock.fireShortcut("karousel-window-move-left");
    Assert.grid(config, tilingArea, 100, [[first, second], [neighbour]], true);

    qtMock.fireShortcut("karousel-focus-stack-next");
    Assert.assert(workspaceMock.activeWindow === second, {
        message: "a non-stacked column must not cycle",
    });
    Assert.grid(config, tilingArea, 100, [[first, second], [neighbour]], true);

    qtMock.fireShortcut("karousel-focus-stack-previous");
    Assert.assert(workspaceMock.activeWindow === second, {
        message: "a non-stacked column must not cycle backwards",
    });
    Assert.grid(config, tilingArea, 100, [[first, second], [neighbour]], true);

    // A single-window column
    workspaceMock.activeWindow = neighbour;
    qtMock.fireShortcut("karousel-focus-stack-next");
    Assert.assert(workspaceMock.activeWindow === neighbour, {
        message: "a single-window column must not move focus",
    });
    qtMock.fireShortcut("karousel-focus-stack-previous");
    Assert.assert(workspaceMock.activeWindow === neighbour, {
        message: "a single-window column must not move focus",
    });
    Assert.grid(config, tilingArea, 100, [[first, second], [neighbour]], true);
});

tests.register("Stack cycle does nothing for a floating window", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const [first, second] = workspaceMock.createClients(2);
    workspaceMock.activeWindow = second;
    qtMock.fireShortcut("karousel-window-move-left");
    qtMock.fireShortcut("karousel-column-toggle-stacked");
    qtMock.fireShortcut("karousel-window-toggle-floating");
    Assert.assert(workspaceMock.activeWindow === second);

    qtMock.fireShortcut("karousel-focus-stack-next");
    Assert.assert(workspaceMock.activeWindow === second, {
        message: "a floating window has no stack to cycle",
    });
    qtMock.fireShortcut("karousel-focus-stack-previous");
    Assert.assert(workspaceMock.activeWindow === second, {
        message: "a floating window has no stack to cycle",
    });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `make test PATTERN="Stack cycle"`

Expected: "Stack cycle does nothing outside a stack" fails on the first `Assert.assert` — without a guard, `focusStackNext` wraps in the non-stacked column and focuses `first`. The floating test already passes at this point, because `world.doIfTiledFocused` never calls the action for a floating window; it stays as a regression guard.

- [ ] **Step 3: Add the guards**

In both `focusStackNext` and `focusStackPrevious` in `src/lib/keyBindings/Actions.ts`, add as the first statement:

```ts
        if (!column.isStacked() || column.getWindowCount() < 2) {
            return;
        }
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `make test PATTERN="Stack cycle"`

Expected: PASS, exit code 0.

- [ ] **Step 5: Run the full suite and lint**

Run: `make test && make lint`

Expected: exit code 0 for both.

- [ ] **Step 6: Commit**

```bash
git add src/tests/flows/stackCycle.ts src/lib/keyBindings/Actions.ts
git commit -m "feat: cycle focus only inside a stacked column"
```

---

### Task 3: Install and hand over for a live check

**Files:**
- No source changes.

- [ ] **Step 1: Build and install**

Run: `./install.sh`

Expected: lint and tests pass, `tsc` writes `package/contents/code/main.js`, the package is installed into `~/.local/share/kwin/scripts/karousel`.

- [ ] **Step 2: Confirm the bindings are in the installed script**

Run: `grep -c "focus-stack-next" ~/.local/share/kwin/scripts/karousel/contents/code/main.js`

Expected: a number greater than 0.

- [ ] **Step 3: Tell the user to re-login**

Report that `Meta+Tab` / `Meta+Shift+Tab` take effect only after a re-login (KWin keeps running the old script), and that `Meta+Tab` stays unassigned in KDE's own shortcut list.
