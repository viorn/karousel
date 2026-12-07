# Gather all windows like the focused one: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a key binding, unassigned by default, that gathers every tiled window of the focused window's class into the focused window's column and stacks it.

**Architecture:** The shortcut runs through `world.doIfTiledFocused`, so it only fires when a tiled window is focused. `Actions.windowsGroupFocusedClass` reads the normalized `resourceClass` and calls `Grid.gatherClassIntoColumn(resourceClass, targetColumn)`. The grid snapshots the class members in desktop order, moves the ones outside the target column to its bottom, and stacks the target column when it ends up with two or more members.

**Tech Stack:** TypeScript compiled with `tsc` into a KWin QML script, node test runner via `run-ts.sh`.

**Spec:** `docs/superpowers/specs/2026-12-07-group-focused-class-design.md`

## Global Constraints

- The shortcut has no `defaultKeySequence`.
- Requires a tiled focused window; a floating or absent focus is a no-op.
- Works regardless of `stackColumnsByDefault` and `groupSameClass`.
- Target column = the focused window's column.
- Scan order: columns left to right, windows top to bottom within a column.
- Members already in the target column keep their positions.
- Members elsewhere are appended to the bottom of the target column in scan order.
- Empty (or whitespace-only) `resourceClass` is a no-op.
- A class with fewer than two tiled windows in total is a no-op.
- Focus stays on the focused window.
- Reuse `Window.moveToColumn(target, true, FocusPassing.Type.None)` and `Column.setStacked`; no direct list manipulation.
- `package/contents/code/main.js` and `package/contents/config/main.xml` are generated and git-ignored; never commit them.

## Review Focus

- The target must be the focused window's column, not the first occurrence — Test A.
- Gathered windows must follow scan order, and windows already in the target column must not move — Test B and Test E.
- The whole collection must happen before any move, because moving the last window of a column destroys that column — implementation constraint.
- Empty `resourceClass` must not gather unrelated windows — Test F.
- Floating focus must not change the layout — Test G.
- A single-window class must not stack the column — Test H.

---

### Task 1: Command, shortcut, and flow tests

**Files:**
- Create: `src/tests/flows/groupFocusedClass.ts`
- Modify: `src/lib/layout/Grid.ts` (add `gatherClassIntoColumn`)
- Modify: `src/lib/keyBindings/Actions.ts` (add `windowsGroupFocusedClass`)
- Modify: `src/lib/keyBindings/definition.ts` (add `windows-group-focused-class`)

**Interfaces:**
- Consumes: `Column.getWindows()`, `Column.setStacked()`, `normalizeResourceClass`, `Window.moveToColumn`, `Desktop.onLayoutChanged`, `world.doIfTiledFocused`.
- Produces:
  - `Grid.gatherClassIntoColumn(resourceClass: string, targetColumn: Column): void`;
  - `Actions.windowsGroupFocusedClass(cm, dm, window, column, grid)`;
  - shortcut name `karousel-windows-group-focused-class`.

- [ ] **Step 1: Write the failing flow tests**

Create `src/tests/flows/groupFocusedClass.ts`:

```ts
function makeFocusedClassClient(resourceClass: string) {
    const client = new MockKwinClient();
    client.resourceClass = resourceClass;
    return client;
}

tests.register("Group focused class gathers into the focused column", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeFocusedClassClient("firefox");
    const konsole = makeFocusedClassClient("konsole");
    const firefox2 = makeFocusedClassClient("firefox");
    workspaceMock.createWindows(firefox1, konsole, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole], [firefox2]], true);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(config, tilingArea, 100, [[konsole], [firefox2, firefox1]], true, [1]);
});

tests.register("Group focused class follows the scan order", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeFocusedClassClient("firefox");
    const firefox2 = makeFocusedClassClient("firefox");
    const konsole = makeFocusedClassClient("konsole");
    const firefox3 = makeFocusedClassClient("firefox");
    workspaceMock.createWindows(firefox1, firefox2, konsole, firefox3);
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2], [konsole], [firefox3]], true);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-window-move-left");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2], [konsole], [firefox3]], true);

    workspaceMock.activeWindow = firefox3;
    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(
        config,
        tilingArea,
        100,
        [[konsole], [firefox3, firefox1, firefox2]],
        true,
        [1],
    );
});

tests.register("Group focused class appends below the same class in the target column", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeFocusedClassClient("firefox");
    const konsole = makeFocusedClassClient("konsole");
    const firefox2 = makeFocusedClassClient("firefox");
    workspaceMock.createWindows(firefox1, konsole, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole], [firefox2]], true);

    workspaceMock.activeWindow = konsole;
    qtMock.fireShortcut("karousel-window-move-right");
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2, konsole]], true);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(config, tilingArea, 100, [[firefox2, konsole, firefox1]], true, [0]);
});

tests.register("Group focused class keeps the class members already in the target column", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeFocusedClassClient("firefox");
    const firefox2 = makeFocusedClassClient("firefox");
    const konsole = makeFocusedClassClient("konsole");
    workspaceMock.createWindows(firefox1, firefox2, konsole);
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2], [konsole]], true);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-window-move-left");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2], [konsole]], true);

    workspaceMock.activeWindow = firefox1;
    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2], [konsole]], true, [0]);
});

tests.register("Group focused class skips an empty resource class", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const unknown1 = makeFocusedClassClient("");
    const unknown2 = makeFocusedClassClient("  ");
    workspaceMock.createWindows(unknown1, unknown2);
    Assert.grid(config, tilingArea, 100, [[unknown1], [unknown2]], true);

    workspaceMock.activeWindow = unknown1;
    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(config, tilingArea, 100, [[unknown1], [unknown2]], true);
});

tests.register("Group focused class does nothing for a floating focus", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeFocusedClassClient("firefox");
    const firefox2 = makeFocusedClassClient("firefox");
    const konsole = makeFocusedClassClient("konsole");
    workspaceMock.createWindows(firefox1, firefox2, konsole);
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2], [konsole]], true);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-window-toggle-floating");
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole]], true);

    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole]], true);
});

tests.register("Group focused class does nothing for a single-window class", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox = makeFocusedClassClient("firefox");
    const konsole = makeFocusedClassClient("konsole");
    workspaceMock.createWindows(firefox, konsole);
    Assert.grid(config, tilingArea, 100, [[firefox], [konsole]], true);

    workspaceMock.activeWindow = firefox;
    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(config, tilingArea, 100, [[firefox], [konsole]], true);
});

tests.register("Group focused class works with stack columns by default", 1, () => {
    const config = getDefaultConfig();
    config.stackColumnsByDefault = true;
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeFocusedClassClient("firefox");
    const konsole = makeFocusedClassClient("konsole");
    const firefox2 = makeFocusedClassClient("firefox");
    workspaceMock.createWindows(firefox1, konsole, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole], [firefox2]], true, [0, 1, 2]);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(config, tilingArea, 100, [[konsole], [firefox2, firefox1]], true, [0, 1]);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `make test PATTERN="Group focused class"`
Expected: failure — `MockQt.fireShortcut` asserts because
`karousel-windows-group-focused-class` is unknown.

- [ ] **Step 3: Add `Grid.gatherClassIntoColumn`**

In `src/lib/layout/Grid.ts`, after `groupSameClassWindows()`:

```ts
public gatherClassIntoColumn(resourceClass: string, targetColumn: Column) {
    const normalizedResourceClass = normalizeResourceClass(resourceClass);
    if (normalizedResourceClass === "") {
        return;
    }

    let memberCount = 0;
    const windowsToMove: Window[] = [];
    for (const column of this.columns.iterator()) {
        for (const window of column.getWindows()) {
            if (normalizeResourceClass(window.client.kwinClient.resourceClass) !== normalizedResourceClass) {
                continue;
            }
            memberCount++;
            if (column !== targetColumn) {
                windowsToMove.push(window);
            }
        }
    }

    if (memberCount < 2) {
        return;
    }

    for (const window of windowsToMove) {
        window.moveToColumn(targetColumn, true, FocusPassing.Type.None);
    }
    targetColumn.setStacked(true);
    this.desktop.onLayoutChanged();
}
```

The collection must finish before the moves: `moveToColumn` destroys a column
when its last window leaves, and iterating the column list while it is being
modified is invalid.

- [ ] **Step 4: Add the action and the shortcut**

In `src/lib/keyBindings/Actions.ts`, after `windowsGroupSameClass`:

```ts
public readonly windowsGroupFocusedClass = (cm: ClientManager, dm: DesktopManager, window: Window, column: Column, grid: Grid) => {
    grid.gatherClassIntoColumn(window.client.kwinClient.resourceClass, column);
};
```

In `src/lib/keyBindings/definition.ts`, after the `windows-group-same-class` entry:

```ts
{
    name: "windows-group-focused-class",
    description: "Gather all tiled windows of the focused window's class into a stack on the current desktop",
    action: () => world.doIfTiledFocused(actions.windowsGroupFocusedClass),
},
```

- [ ] **Step 5: Run the targeted tests**

Run: `make test PATTERN="Group focused class"`
Expected: all eight tests run and the process exits with code 0.

- [ ] **Step 6: Run the full suite and lint**

Run: `make test`
Expected: exit code 0, no failed assertions.

Run: `make lint`
Expected: exit code 0, no eslint errors.

- [ ] **Step 7: Commit**

```bash
git add src/lib src/tests/flows/groupFocusedClass.ts \
  docs/superpowers/specs/2026-12-07-group-focused-class-design.md \
  docs/superpowers/plans/2026-12-07-group-focused-class.md
git commit -m "feat: add a shortcut to gather the focused window's class"
```

---

### Task 2: Document the shortcut

**Files:**
- Modify: `README.md` (fork section, after the `windows-group-same-class` paragraph)

**Interfaces:**
- Consumes: the shortcut name `windows-group-focused-class` from Task 1.
- Produces: user documentation only.

- [ ] **Step 1: Document it in the README**

Append to the "Group windows of the same class into stacks" subsection:

```markdown
`windows-group-focused-class` is the single-class variant: bind it in KDE
System Settings (also unassigned by default), focus a tiled window and it moves
every tiled window of that class on the current desktop into the focused
window's column, appends them below the existing ones in desktop scan order and
stacks the column. Other columns are untouched, emptied columns disappear, and
a floating focus or an empty class does nothing.
```

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: describe the focused-class gathering shortcut"
```
