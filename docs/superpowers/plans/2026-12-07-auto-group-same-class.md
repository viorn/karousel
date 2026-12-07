# Auto-group same-class windows into stacks: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `groupSameClass` setting so a window that becomes tiled joins an existing stacked column that contains a window of the same `resourceClass`.

**Architecture:** A new boolean is passed through `Config` into `LayoutConfig`. `ClientState.Tiled` asks `Grid` for a matching stacked column instead of always creating a new one. `Grid` prefers the last focused column and falls back to the rightmost stacked column of that class. The setting is exposed as a checkbox and documented in the README.

**Tech Stack:** TypeScript compiled with `tsc` into a KWin QML script, Qt `.ui` XML, generated KConfig `.xml`, node test runner via `run-ts.sh`.

**Spec:** `docs/superpowers/specs/2026-12-07-auto-group-same-class-design.md`

## Global Constraints

- `groupSameClass` defaults to `false`.
- Grouping happens only when both `groupSameClass` and `stackColumnsByDefault` are on.
- Matching is an exact `resourceClass` comparison, trimmed and case-insensitive; an empty or whitespace-only class never matches.
- Only currently stacked columns are eligible; a column unstacked with Meta+X is skipped.
- Column choice: the last focused column when it matches, otherwise the rightmost matching column.
- Moving a tiled window to another desktop keeps creating a new column (`Tiled.moveWindowToGrid` unchanged).
- `package/contents/code/main.js` and `package/contents/config/main.xml` are generated and git-ignored; never commit them.
- Configuration changes need a script restart; no live regrouping.
- User-facing strings, verbatim:
  - checkbox text: `Group windows of the same class into stacks`
  - checkbox tooltip: `New tiled windows join a stacked column of the same class. Only works together with 'Stack columns by default'`

## Review Focus

- Empty `resourceClass` must never group, otherwise helpers and splash windows collapse into one column — Test A.
- A window of a different class must not join — Test A.
- A column the user unstacked with Meta+X must not receive new windows — Test C.
- When the last focused column does not match, the rightmost matching column must win, not the leftmost — Test C.
- With `stackColumnsByDefault` off, behavior must be exactly as before — Test B.
- A floating window tiled manually must join like any other newly tiled window — Test D.

---

### Task 1: Behavior, config plumbing, and flow tests

**Files:**
- Create: `src/tests/flows/groupSameClass.ts`
- Modify: `src/lib/config/definition.ts` (insert after the `stackColumnsByDefault` entry)
- Modify: `src/lib/config/config.ts` (insert after `stackColumnsByDefault`)
- Modify: `src/lib/layout/LayoutConfig.ts` (insert after `stackColumnsByDefault`)
- Modify: `src/lib/world/World.ts` (layout config literal, after `stackColumnsByDefault`)
- Modify: `src/lib/utils/strings.ts` (append helper)
- Modify: `src/lib/layout/Column.ts` (add `isStacked`, `hasWindowOfClass`)
- Modify: `src/lib/layout/Grid.ts` (add `getStackColumnForClass`)
- Modify: `src/lib/world/clientState/Tiled.ts` (column choice in the constructor)

**Interfaces:**
- Consumes: `Grid.getLastFocusedColumn()`, `Column.isStacked()`, `Column.hasWindowOfClass()`, `LinkedList.iteratorReverse()`, `Window.moveToColumn` (unchanged).
- Produces:
  - `Config.groupSameClass: boolean`, `LayoutConfig.groupSameClass: boolean`;
  - `normalizeResourceClass(resourceClass: string): string` (global, in `strings.ts`);
  - `Column.isStacked(): boolean`;
  - `Column.hasWindowOfClass(normalizedResourceClass: string): boolean`;
  - `Grid.getStackColumnForClass(resourceClass: string): Column | null`.

- [ ] **Step 1: Write the failing flow tests**

Create `src/tests/flows/groupSameClass.ts`:

```ts
function makeClient(resourceClass: string) {
    const client = new MockKwinClient();
    client.resourceClass = resourceClass;
    return client;
}

tests.register("Group same class by default", 1, () => {
    const config = getDefaultConfig();
    config.stackColumnsByDefault = true;
    config.groupSameClass = true;
    const { workspaceMock } = init(config);

    const firefox1 = makeClient("firefox");
    const firefox2 = makeClient("firefox");
    workspaceMock.createWindows(firefox1, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2]], true, [0]);

    const terminal = makeClient("konsole");
    workspaceMock.createWindows(terminal);
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2], [terminal]], true, [0]);

    const unknown1 = makeClient("");
    const unknown2 = makeClient("  ");
    workspaceMock.createWindows(unknown1, unknown2);
    Assert.grid(
        config,
        tilingArea,
        100,
        [[firefox1, firefox2], [terminal], [unknown1], [unknown2]],
        true,
        [0],
    );
});

tests.register("Group same class is off without stack columns by default", 1, () => {
    const config = getDefaultConfig();
    config.groupSameClass = true;
    const { workspaceMock } = init(config);

    const firefox1 = makeClient("firefox");
    const firefox2 = makeClient("firefox");
    workspaceMock.createWindows(firefox1, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2]], true);
});

tests.register("Group same class skips unstacked columns and picks the rightmost match", 1, () => {
    const config = getDefaultConfig();
    config.stackColumnsByDefault = true;
    config.groupSameClass = true;
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeClient("firefox");
    const firefox2 = makeClient("firefox");
    const terminal = makeClient("konsole");
    workspaceMock.createWindows(firefox1, firefox2, terminal);
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2], [terminal]], true, [0]);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-column-toggle-stacked"); // [0] is now unstacked

    const firefox3 = makeClient("firefox");
    workspaceMock.createWindows(firefox3);
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2], [terminal], [firefox3]], true);

    const firefox4 = makeClient("firefox");
    workspaceMock.createWindows(firefox4); // last focused column matches
    Assert.grid(
        config,
        tilingArea,
        100,
        [[firefox1, firefox2], [terminal], [firefox3, firefox4]],
        true,
        [2],
    );

    workspaceMock.activeWindow = terminal;
    const firefox5 = makeClient("firefox");
    workspaceMock.createWindows(firefox5); // last focused does not match, rightmost does
    Assert.grid(
        config,
        tilingArea,
        100,
        [[firefox1, firefox2], [terminal], [firefox3, firefox4, firefox5]],
        true,
        [2],
    );
});

tests.register("Group same class when a floating window is tiled", 1, () => {
    const config = getDefaultConfig();
    config.stackColumnsByDefault = true;
    config.groupSameClass = true;
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeClient("firefox");
    const firefox2 = makeClient("firefox");
    workspaceMock.createWindows(firefox1, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2]], true, [0]);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-window-toggle-floating");
    Assert.grid(config, tilingArea, 100, [[firefox1]], true);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-window-toggle-floating");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2]], true, [0]);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `make test PATTERN="Group same class"`
Expected: failure to compile, with `Property 'groupSameClass' does not exist on type 'Config'`.

- [ ] **Step 3: Add the setting to the config chain**

In `src/lib/config/definition.ts`, after the `stackColumnsByDefault` entry:

```ts
{
    name: "groupSameClass",
    type: "Bool",
    default: false,
},
```

In `src/lib/config/config.ts`, after `stackColumnsByDefault: boolean;`:

```ts
groupSameClass: boolean;
```

In `src/lib/layout/LayoutConfig.ts`, after `stackColumnsByDefault: boolean;`:

```ts
groupSameClass: boolean;
```

In `src/lib/world/World.ts`, in the layout config literal after
`stackColumnsByDefault: config.stackColumnsByDefault,`:

```ts
groupSameClass: config.groupSameClass,
```

- [ ] **Step 4: Add the matching helpers**

Append to `src/lib/utils/strings.ts`:

```ts
function normalizeResourceClass(resourceClass: string) {
    return resourceClass.trim().toLowerCase();
}
```

In `src/lib/layout/Column.ts`, next to `getWidth()`:

```ts
public isStacked() {
    return this.stacked;
}

public hasWindowOfClass(normalizedResourceClass: string) {
    for (const window of this.windows.iterator()) {
        if (normalizeResourceClass(window.client.kwinClient.resourceClass) === normalizedResourceClass) {
            return true;
        }
    }
    return false;
}
```

In `src/lib/layout/Grid.ts`, next to `getLastFocusedWindow()`:

```ts
public getStackColumnForClass(resourceClass: string) {
    const normalizedResourceClass = normalizeResourceClass(resourceClass);
    if (normalizedResourceClass === "") {
        return null;
    }

    const lastFocusedColumn = this.getLastFocusedColumn();
    if (lastFocusedColumn !== null &&
        lastFocusedColumn.isStacked() &&
        lastFocusedColumn.hasWindowOfClass(normalizedResourceClass)
    ) {
        return lastFocusedColumn;
    }

    for (const column of this.columns.iteratorReverse()) {
        if (column.isStacked() && column.hasWindowOfClass(normalizedResourceClass)) {
            return column;
        }
    }
    return null;
}
```

- [ ] **Step 5: Use the matching column when a window becomes tiled**

In `src/lib/world/clientState/Tiled.ts`, replace the constructor lines

```ts
const column = new Column(grid, grid.getLastFocusedColumn() ?? grid.getLastColumn());
const window = new Window(client, column);
```

with

```ts
const column = Tiled.getColumnForClient(client, grid);
const window = new Window(client, column);
```

and add to `ClientState.Tiled`, before `moveWindowToGrid`:

```ts
private static getColumnForClient(client: ClientWrapper, grid: Grid) {
    if (grid.config.stackColumnsByDefault && grid.config.groupSameClass) {
        const column = grid.getStackColumnForClass(client.kwinClient.resourceClass);
        if (column !== null) {
            return column;
        }
    }
    return new Column(grid, grid.getLastFocusedColumn() ?? grid.getLastColumn());
}
```

`moveWindowToGrid` keeps constructing a new `Column` directly.

- [ ] **Step 6: Run the targeted tests**

Run: `make test PATTERN="Group same class"`
Expected: all four tests run and the process exits with code 0.

- [ ] **Step 7: Run the full suite and lint**

Run: `make test`
Expected: exit code 0, no failed assertions.

Run: `make lint`
Expected: exit code 0, no eslint errors.

- [ ] **Step 8: Commit**

```bash
git add src/lib src/tests/flows/groupSameClass.ts \
  docs/superpowers/specs/2026-12-07-auto-group-same-class-design.md \
  docs/superpowers/plans/2026-12-07-auto-group-same-class.md
git commit -m "feat: group same-class windows into stacks"
```

---

### Task 2: Settings checkbox and README

**Files:**
- Modify: `package/contents/ui/config.ui` (insert after `kcfg_stackColumnsByDefault`)
- Modify: `README.md` (fork section, after "Floating by default")

**Interfaces:**
- Consumes: the `groupSameClass` config entry generated into `package/contents/config/main.xml` by `make build`.
- Produces: a `kcfg_groupSameClass` checkbox; no code interface.

- [ ] **Step 1: Add the checkbox**

Insert after the `kcfg_stackColumnsByDefault` `</item>` in
`package/contents/ui/config.ui`:

```xml
<item>
    <widget class="QCheckBox" name="kcfg_groupSameClass">
        <property name="text">
            <string>Group windows of the same class into stacks</string>
        </property>
        <property name="toolTip">
            <string>New tiled windows join a stacked column of the same class. Only works together with 'Stack columns by default'</string>
        </property>
    </widget>
</item>
```

- [ ] **Step 2: Document it in the README**

Add a subsection to `## Changes in this fork`, after the "Floating by default"
section:

```markdown
### Group windows of the same class into stacks

The `Behavior` tab has a "Group windows of the same class into stacks"
checkbox. Together with "Stack columns by default" it makes a window that
becomes tiled join an existing stacked column of the same application class
(`resourceClass`) instead of opening a new column. The last focused matching
column wins, otherwise the rightmost one. A column unstacked with the
toggle-stacked shortcut is left alone. This applies when a window opens tiled,
when it is tiled manually, and when "Tile all floating windows" runs it; it
needs a script restart like every other setting.
```

- [ ] **Step 3: Build and check the generated config**

Run: `make build`
Expected: exit code 0; `package/contents/config/main.xml` now contains
`groupSameClass`, and `git status --short` does not list generated files.

- [ ] **Step 4: Commit**

```bash
git add package/contents/ui/config.ui README.md
git commit -m "feat: expose same-class grouping in the UI"
```