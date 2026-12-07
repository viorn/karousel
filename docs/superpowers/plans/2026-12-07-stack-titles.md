# Stacked columns: show every window's top strip: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In a stacked column, put the focused window last in the visual cascade so every other window shows its top strip (title bar).

**Architecture:** `Column` gets a private `getStackOrder()`: the windows in list order except the focus taker, then the focus taker. `arrangeStacked` and `arrangeZ` use it. `onWindowFocused` forces a desktop re-arrange when stacked so the focused window moves to its new slot. `Assert.grid` mirrors the order by moving `Workspace.activeWindow` to the end of the expected column.

**Tech Stack:** TypeScript compiled with `tsc` into a KWin QML script, node test runner via `run-ts.sh`.

**Spec:** `docs/superpowers/specs/2026-12-07-stack-titles-design.md`

## Global Constraints

- `stackOffsetX`, `stackOffsetY`, the column width and the height formulas stay as they are.
- The list order (used by move-up/move-down) does not change.
- A stacked column with a focus taker shows it last and fully visible; a column with no focus taker keeps the list order.
- Only stacked columns with two or more windows are affected.
- `Assert.grid` must stay a faithful oracle for the production geometry.
- `package/contents/code/main.js` and `package/contents/config/main.xml` are generated and git-ignored; never commit them.

## Review Focus

- The focused window must be the bottom-most in the cascade and therefore fully visible — Test 1.
- Background windows must keep the list order, regardless of where the focused window is in the list — Test 1.
- With no focus taker the list order must be used unchanged — existing tests in `stacked.ts` cover it.
- Changing focus inside a stacked column must re-arrange, not just raise — Test 2.
- Unstacked columns must not change at all.

---

### Task 1: Cascade order, Z-order, focus re-arrange, and tests

**Files:**
- Modify: `src/tests/flows/stacked.ts` (add two tests)
- Modify: `src/tests/utils/Assert.ts` (stacked column order)
- Modify: `src/lib/layout/Column.ts` (`getStackOrder`, `arrangeStacked`, `arrangeZ`, `onWindowFocused`)

**Interfaces:**
- Consumes: `Column.windows` (private, same class), `Column.focusTaker`, `Window.column`, `Desktop.forceArrange()`, `Workspace.activeWindow`.
- Produces: private `Column.getStackOrder(): Window[]`; no public API change.

- [x] **Step 1: Write the failing flow tests**

Append to `src/tests/flows/stacked.ts`:

```ts
tests.register("Stacked puts the focused window last in the cascade", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const [first, second, third] = workspaceMock.createClients(3);
    workspaceMock.activeWindow = second;
    qtMock.fireShortcut("karousel-window-move-left");
    workspaceMock.activeWindow = third;
    qtMock.fireShortcut("karousel-window-move-left");
    Assert.grid(config, tilingArea, 100, [[first, second, third]], true);

    workspaceMock.activeWindow = second;
    qtMock.fireShortcut("karousel-column-toggle-stacked");
    Assert.grid(config, tilingArea, 100, [[first, second, third]], true, [0], {
        message: "the focused window must be at the bottom of the cascade, the others in list order",
    });
});

tests.register("Stacked re-cascades when the focus changes", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const [first, second, third] = workspaceMock.createClients(3);
    workspaceMock.activeWindow = second;
    qtMock.fireShortcut("karousel-window-move-left");
    workspaceMock.activeWindow = third;
    qtMock.fireShortcut("karousel-window-move-left");

    workspaceMock.activeWindow = third;
    qtMock.fireShortcut("karousel-column-toggle-stacked");
    Assert.grid(config, tilingArea, 100, [[first, second, third]], true, [0]);

    qtMock.fireShortcut("karousel-focus-up"); // focuses `second`
    Assert.grid(config, tilingArea, 100, [[first, second, third]], true, [0], {
        message: "the newly focused window must move to the bottom of the cascade",
    });
});
```

The expected arrays stay in list order: `Assert.grid` moves the active window
to the end itself.

- [x] **Step 2: Run the tests to verify they fail**

Run: `make test PATTERN="Stacked"`
Expected: the two new tests fail with a rect mismatch (the focused window is
still drawn in its list slot), the existing `Stacked` test fails as well once
the oracle is changed; at this point the two new tests must fail with the
current oracle.

- [x] **Step 3: Make the oracle focus-aware**

In `src/tests/utils/Assert.ts`, inside `grid()`, before the column loop:

```ts
function getStackOrder(column: MockKwinClient[]) {
    const activeWindow = Workspace.activeWindow;
    const focusedIndex = activeWindow === null ? -1 : column.indexOf(activeWindow as MockKwinClient);
    if (focusedIndex < 0) {
        return column;
    }
    return column.slice(0, focusedIndex).concat(column.slice(focusedIndex + 1), [column[focusedIndex]]);
}
```

and use it when reading the column:

```ts
const column = stacked ? getStackOrder(grid[iColumn]) : grid[iColumn];
```

- [x] **Step 4: Run the tests to verify the oracle change is the only failure**

Run: `make test PATTERN="Stacked"`
Expected: the two new tests fail on the focused window's slot; the existing
`Stacked` test now fails too, because production still draws in list order.
This confirms the oracle matches the intended behavior, not the old one.

- [x] **Step 5: Implement the cascade order**

In `src/lib/layout/Column.ts`, replace `arrangeStacked` and `arrangeZ`:

```ts
private getStackOrder() {
    const stackOrder: Window[] = [];
    let focusTakerFound = false;
    for (const window of this.windows.iterator()) {
        if (window === this.focusTaker) {
            focusTakerFound = true;
        } else {
            stackOrder.push(window);
        }
    }
    if (focusTakerFound) {
        stackOrder.push(this.focusTaker!);
    }
    return stackOrder;
}

public arrangeStacked(x: number) {
    const nWindows = this.windows.length();
    const windowWidth = this.width - (nWindows - 1) * this.grid.config.stackOffsetX;
    const windowHeight = this.grid.desktop.tilingArea.height - (nWindows - 1) * this.grid.config.stackOffsetY;

    let windowX = x;
    let windowY = this.grid.desktop.tilingArea.y;
    for (const window of this.getStackOrder()) {
        window.arrange(windowX, windowY, windowWidth, windowHeight);
        windowX += this.grid.config.stackOffsetX;
        windowY += this.grid.config.stackOffsetY;
    }

    this.arrangeZ();
}

public arrangeZ() {
    for (const window of this.getStackOrder()) {
        window.raise();
    }
}
```

- [x] **Step 6: Re-arrange on focus change**

In `Column.onWindowFocused()`:

```ts
public onWindowFocused(window: Window) {
    this.grid.onColumnFocused(this, window);
    this.focusTaker = window;
    if (this.stacked) {
        this.arrangeZ();
        this.grid.desktop.forceArrange();
    }
}
```

`World.do` arranges the desktop right after the focus handler, so the new
cascade lands in the same update.

- [x] **Step 7: Run the targeted tests**

Run: `make test PATTERN="Stacked"`
Expected: all tests run and the process exits with code 0.

- [x] **Step 8: Run the full suite and lint**

Run: `make test`
Expected: exit code 0, no failed assertions.

Run: `make lint`
Expected: exit code 0, no eslint errors.

- [x] **Step 9: Commit**

```bash
git add src/lib/layout/Column.ts src/tests/flows/stacked.ts src/tests/utils/Assert.ts \
  docs/superpowers/specs/2026-12-07-stack-titles-design.md \
  docs/superpowers/plans/2026-12-07-stack-titles.md
git commit -m "feat: show the top strip of every window in a stack"
```

---

### Task 2: Document the stacked layout

**Files:**
- Modify: `README.md` (fork section, after the shortcuts table or after "Focus follows the window in view")

**Interfaces:**
- Produces: user documentation only.

- [x] **Step 1: Document it in the README**

Add a subsection:

```markdown
### Stacked columns show every window's top strip

The focused window of a stacked column is drawn last in the cascade, at the
bottom slot and on top of the others. Every other window keeps its position in
the stack order and peeks out above it, which exposes its top strip: the title
bar for windows with server-side decorations, the top of the client area (for
example the tab bar) for client-side-decorated apps like Firefox. Changing the
focus inside the stack moves the newly focused window to the bottom slot and
re-cascades the column.
```

- [x] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: describe the stacked column cascade"
```