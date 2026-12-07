# Group same-class windows into stacks: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a key binding, unassigned by default, that gathers all tiled windows of the same class on the current desktop into stacks.

**Architecture:** A new action `Actions.windowsGroupSameClass` resolves the current desktop and calls `Grid.groupSameClassWindows()`. The grid snapshots its columns, groups the windows by normalized `resourceClass`, moves every extra member of a group to the bottom of the column of the group's first window, and forces that column into stacked mode. Empty columns disappear through the existing `onWindowRemoved` path. `Column` gains a public window iterator and `setStacked`.

**Tech Stack:** TypeScript compiled with `tsc` into a KWin QML script, node test runner via `run-ts.sh`.

**Spec:** `docs/superpowers/specs/2026-12-07-group-same-class-action-design.md`

## Global Constraints

- The shortcut has no `defaultKeySequence`.
- Works regardless of `stackColumnsByDefault` and `groupSameClass`.
- Operates on the current desktop grid; no focused window required.
- Scan order: columns left to right, windows top to bottom within a column.
- The target column is the column of the group's first window in scan order.
- Extra members are appended to the bottom of the target column in scan order.
- The target column is forced into stacked mode, even if it was unstacked.
- Windows with an empty (or whitespace-only) `resourceClass` are never grouped.
- Classes with fewer than two windows are left alone.
- No floating or untiling; only moves between existing columns.
- Reuse `Window.moveToColumn(target, true, FocusPassing.Type.None)`; it already returns early when the window is in the target column.
- `package/contents/code/main.js` and `package/contents/config/main.xml` are generated and git-ignored; never commit them.

## Review Focus

- Group order must follow first occurrence, so the leftmost column of a class wins — Test 1.
- Windows already in the target column must keep their relative order — Test 4.
- A column emptied by the command must be removed, and the remaining column order must not change — Test 1.
- The target column must be stacked afterwards even if the user unstacked it — Test 5.
- Empty `resourceClass` must not merge unrelated windows — Test 6.
- With nothing to group the layout must not change at all — Test 7.

---

### Task 1: Command, shortcut, and flow tests

**Files:**
- Create: `src/tests/flows/groupSameClassAction.ts`
- Modify: `src/lib/layout/Column.ts` (add `getWindows`, `setStacked`)
- Modify: `src/lib/layout/Grid.ts` (add `groupSameClassWindows`)
- Modify: `src/lib/keyBindings/Actions.ts` (add `windowsGroupSameClass`)
- Modify: `src/lib/keyBindings/definition.ts` (add `windows-group-same-class`)

**Interfaces:**
- Consumes: `Grid.columns` (private, same class), `Column.getWindows()`, `Column.setStacked()`, `normalizeResourceClass`, `Window.moveToColumn`, `DesktopManager.getCurrentDesktop()`, `Desktop.grid`.
- Produces:
  - `Column.getWindows(): Iterable<Window>`;
  - `Column.setStacked(stacked: boolean): void`;
  - `Grid.groupSameClassWindows(): void`;
  - `Actions.windowsGroupSameClass(cm, dm)`;
  - shortcut name `karousel-windows-group-same-class`.

- [ ] **Step 1: Write the failing flow tests**

Create `src/tests/flows/groupSameClassAction.ts`:

```ts
function makeClient(resourceClass: string) {
    const client = new MockKwinClient();
    client.resourceClass = resourceClass;
    return client;
}

tests.register("Group same class action gathers a class spread over columns", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeClient("firefox");
    const konsole = makeClient("konsole");
    const firefox2 = makeClient("firefox");
    const firefox3 = makeClient("firefox");
    workspaceMock.createWindows(firefox1, konsole, firefox2, firefox3);
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole], [firefox2], [firefox3]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2, firefox3], [konsole]], true, [0]);
});

tests.register("Group same class action keeps the scan order", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeClient("firefox");
    const firefox2 = makeClient("firefox");
    const firefox3 = makeClient("firefox");
    const firefox4 = makeClient("firefox");
    workspaceMock.createWindows(firefox1, firefox2, firefox3, firefox4);
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2], [firefox3], [firefox4]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2, firefox3, firefox4]], true, [0]);
});

tests.register("Group same class action leaves other classes in a shared column", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeClient("firefox");
    const konsole = makeClient("konsole");
    const firefox2 = makeClient("firefox");
    workspaceMock.createWindows(firefox1, konsole, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole], [firefox2]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2], [konsole]], true, [0]);
});

tests.register("Group same class action keeps windows already in the target column", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeClient("firefox");
    const firefox2 = makeClient("firefox");
    const firefox3 = makeClient("firefox");
    workspaceMock.createWindows(firefox1, firefox2, firefox3);
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2], [firefox3]], true);

    workspaceMock.activeWindow = firefox1;
    qtMock.fireShortcut("karousel-window-move-right"); // firefox2's column is now [firefox2, firefox1]
    Assert.grid(config, tilingArea, 100, [[firefox2, firefox1], [firefox3]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[firefox2, firefox1, firefox3]], true, [0]);
});

tests.register("Group same class action stacks an unstacked column", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeClient("firefox");
    const firefox2 = makeClient("firefox");
    workspaceMock.createWindows(firefox1, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2]], true);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-window-move-left");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2]], true, [0]);
});

tests.register("Group same class action skips an empty resource class", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const unknown1 = makeClient("");
    const unknown2 = makeClient("  ");
    workspaceMock.createWindows(unknown1, unknown2);
    Assert.grid(config, tilingArea, 100, [[unknown1], [unknown2]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[unknown1], [unknown2]], true);
});

tests.register("Group same class action is a no-op without a duplicate class", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox = makeClient("firefox");
    const konsole = makeClient("konsole");
    workspaceMock.createWindows(firefox, konsole);
    Assert.grid(config, tilingArea, 100, [[firefox], [konsole]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[firefox], [konsole]], true);
});

tests.register("Group same class action works with the grouping settings off", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeClient("firefox");
    const konsole = makeClient("konsole");
    const firefox2 = makeClient("firefox");
    workspaceMock.createWindows(firefox1, konsole, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole], [firefox2]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2], [konsole]], true, [0]);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `make test PATTERN="Group same class action"`
Expected: failure — `fireShortcut` cannot find `karousel-windows-group-same-class`
(`Assert.assert(false)` in `MockQt.fireShortcut`).

- [ ] **Step 3: Add `Column.getWindows` and `Column.setStacked`**

In `src/lib/layout/Column.ts`, after `getLastWindow()`:

```ts
public *getWindows() {
    yield* this.windows.iterator();
}
```

After `isStacked()`:

```ts
public setStacked(stacked: boolean) {
    if (this.stacked === stacked) {
        return;
    }
    this.stacked = stacked;
    this.grid.desktop.onLayoutChanged();
}
```

- [ ] **Step 4: Add `Grid.groupSameClassWindows`**

In `src/lib/layout/Grid.ts`, after `getStackColumnForClass()`:

```ts
public groupSameClassWindows() {
    interface Entry {
        window: Window;
        column: Column;
        resourceClass: string;
    }

    const entries: Entry[] = [];
    for (const column of this.columns.iterator()) {
        for (const window of column.getWindows()) {
            const resourceClass = normalizeResourceClass(window.client.kwinClient.resourceClass);
            if (resourceClass !== "") {
                entries.push({ window, column, resourceClass });
            }
        }
    }

    const groups = new Map<string, Entry[]>();
    for (const entry of entries) {
        const group = groups.get(entry.resourceClass);
        if (group === undefined) {
            groups.set(entry.resourceClass, [entry]);
        } else {
            group.push(entry);
        }
    }

    let changed = false;
    for (const group of groups.values()) {
        if (group.length < 2) {
            continue;
        }
        const targetColumn = group[0].column;
        for (const entry of group.slice(1)) {
            entry.window.moveToColumn(targetColumn, true, FocusPassing.Type.None);
            changed = true;
        }
        targetColumn.setStacked(true);
    }

    if (changed) {
        this.desktop.onLayoutChanged();
    }
}
```

- [ ] **Step 5: Add the action and the shortcut**

In `src/lib/keyBindings/Actions.ts`, after `windowsTileAll`:

```ts
public readonly windowsGroupSameClass = (cm: ClientManager, dm: DesktopManager) => {
    const desktop = dm.getCurrentDesktop();
    if (desktop === undefined) {
        return;
    }
    desktop.grid.groupSameClassWindows();
};
```

In `src/lib/keyBindings/definition.ts`, after the `windows-tile-all` entry:

```ts
{
    name: "windows-group-same-class",
    description: "Group tiled windows of the same class into stacks on the current desktop",
    action: () => world.do(actions.windowsGroupSameClass),
},
```

- [ ] **Step 6: Run the targeted tests**

Run: `make test PATTERN="Group same class action"`
Expected: all eight tests run and the process exits with code 0.

- [ ] **Step 7: Run the full suite and lint**

Run: `make test`
Expected: exit code 0, no failed assertions.

Run: `make lint`
Expected: exit code 0, no eslint errors.

- [ ] **Step 8: Commit**

```bash
git add src/lib src/tests/flows/groupSameClassAction.ts \
  docs/superpowers/specs/2026-12-07-group-same-class-action-design.md \
  docs/superpowers/plans/2026-12-07-group-same-class-action.md
git commit -m "feat: add a shortcut to group same-class windows"
```

---

### Task 2: Document the shortcut

**Files:**
- Modify: `README.md` (fork section, after "Group windows of the same class into stacks")

**Interfaces:**
- Consumes: the shortcut name `windows-group-same-class` from Task 1.
- Produces: user documentation only.

- [ ] **Step 1: Document it in the README**

Append to the "Group windows of the same class into stacks" subsection:

```markdown
The setting only applies to windows that become tiled after it is enabled. To
group windows that are already open, bind `windows-group-same-class` in KDE
System Settings (no key is assigned by default). It scans all tiled windows on
the current desktop, left to right and top to bottom, and for every class with
two or more windows moves all of them into the column of the first one, in scan
order. Columns that become empty disappear and the target column is forced into
stacked mode. It ignores both grouping settings and the current stacked state.
```

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: describe the same-class grouping shortcut"
```
