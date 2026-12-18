# Karousel
Scrollable tiling Kwin script. Works especially well with ultrawide screens.
Use with [this](https://github.com/peterfajdiga/kwin4_effect_geometry_change) for animations.

https://github.com/peterfajdiga/karousel/assets/22796326/2ab62d18-09c7-45f9-8fda-e5e36b8d7a02

A scrollable tiling window manager tiles windows, but it does not maximize their widths. Instead, it leaves the width of windows to the user's control.
Windows are automatically centered when possible. And when running out of width, windows can be scrolled through horizontally.

Similar window managers include [PaperWM](https://github.com/paperwm/PaperWM),
[Niri](https://github.com/YaLTeR/niri), and
[Cardboard](https://gitlab.com/cardboardwm/cardboard).

## Dependencies
Karousel requires the following QML modules:
- QtQuick 6.0
- org.kde.kwin 3.0
- org.kde.notification 1.0

## Limitations
- Doesn't support multiple screens
- Doesn't support windows on all desktops
- Doesn't support windows on multiple activities

## Installation
First install the _org.kde.notification_ QML module (_qml-module-org-kde-notifications_ package on Ubuntu).

Then download the [latest release](https://github.com/peterfajdiga/karousel/releases/latest) and extract it into _~/.local/share/kwin/scripts/_.

Or clone the repo and run `make install` (requires npm, node, and tsc).

## Key bindings
The key bindings can be configured in KDE System Settings among KWin's own keyboard shortcuts.
Here's the default ones:
| Shortcut                 | Action                                                                                                                         |
| ---                      | ---                                                                                                                            |
| Meta+Space               | Toggle floating                                                                                                                |
| Meta+Shift+Space         | Tile all floating windows on the current desktop (One-way: never floats a window)                                              |
| Meta+Shift+X             | Group tiled windows of the same class into stacks on the current desktop                                                       |
| Meta+Alt+X               | Gather all tiled windows of the focused window's class into a stack on the current desktop                                     |
| Meta+Left                | Move focus left                                                                                                                |
| Meta+Right               | Move focus right                                                                                                               |
| Meta+Ctrl+K              | Move focus up                                                                                                                  |
| Meta+Ctrl+J              | Move focus down                                                                                                                |
| (unassigned)             | Move focus to the next window in grid                                                                                          |
| (unassigned)             | Move focus to the previous window in grid                                                                                      |
| Meta+Home                | Move focus to start                                                                                                            |
| Meta+End                 | Move focus to end                                                                                                              |
| Meta+Tab                 | Focus the next window in the stack (Wraps from the last window to the first)                                                   |
| Meta+Shift+Tab           | Focus the previous window in the stack (Wraps from the first window to the last)                                               |
| Meta+Shift+Left          | Move window left (Moves window out of and into columns)                                                                        |
| Meta+Shift+Right         | Move window right (Moves window out of and into columns)                                                                       |
| Meta+Shift+W             | Move window up                                                                                                                 |
| Meta+Shift+S             | Move window down                                                                                                               |
| (unassigned)             | Move window to the next position in grid                                                                                       |
| (unassigned)             | Move window to the previous position in grid                                                                                   |
| Meta+Shift+Home          | Move window to start                                                                                                           |
| Meta+Shift+End           | Move window to end                                                                                                             |
| (unassigned)             | Increase window height upwards                                                                                                 |
| (unassigned)             | Increase window height downwards                                                                                               |
| Meta+X                   | Toggle stacked layout for focused column (Only the active window visible)                                                      |
| Meta+Ctrl+Shift+A        | Move column left                                                                                                               |
| Meta+Ctrl+Shift+D        | Move column right                                                                                                              |
| Meta+Ctrl+Shift+Home     | Move column to start                                                                                                           |
| Meta+Ctrl+Shift+End      | Move column to end                                                                                                             |
| (unassigned)             | Move column to the next desktop                                                                                                |
| (unassigned)             | Move column to the previous desktop                                                                                            |
| Meta+Ctrl++              | Increase column width                                                                                                          |
| Meta+Ctrl+-              | Decrease column width                                                                                                          |
| (unassigned)             | Increase column width to maximum                                                                                               |
| (unassigned)             | Decrease column width to minimum                                                                                               |
| Meta+Ctrl+W              | Cycle through preset column widths                                                                                             |
| Meta+Ctrl+Shift+W        | Cycle through preset column widths in reverse                                                                                  |
| Meta+Ctrl+X              | Equalize widths of visible columns                                                                                             |
| Meta+Ctrl+A              | Squeeze left column onto the screen (Clashes with default KDE shortcuts, may require manual remapping)                         |
| Meta+Ctrl+D              | Squeeze right column onto the screen                                                                                           |
| Meta+Alt+Return          | Center focused window (Scrolls so that the focused window is centered in the screen)                                           |
| Meta+Alt+A               | Scroll one column to the left                                                                                                  |
| Meta+Alt+D               | Scroll one column to the right                                                                                                 |
| Meta+Alt+PgUp            | Scroll left                                                                                                                    |
| Meta+Alt+PgDown          | Scroll right                                                                                                                   |
| Meta+Alt+Home            | Scroll to start                                                                                                                |
| Meta+Alt+End             | Scroll to end                                                                                                                  |
| Meta+Ctrl+Return         | Move Karousel grid to the current screen                                                                                       |
| (unassigned)             | Move this and all following columns to the next desktop                                                                        |
| (unassigned)             | Move this and all following columns to the previous desktop                                                                    |
| Meta+Ctrl+[N]            | Move focus to column N                                                                                                         |
| Meta+Shift+[N]           | Move window to column N (Requires manual remapping according to your keyboard layout, e.g. Meta+Shift+1 -> Meta+!)             |
| Meta+Ctrl+Shift+[N]      | Move column to position N (Requires manual remapping according to your keyboard layout, e.g. Meta+Ctrl+Shift+1 -> Meta+Ctrl+!) |
| Meta+Ctrl+Shift+F[N]     | Move column to desktop N                                                                                                       |
| Meta+Ctrl+Shift+Alt+F[N] | Move this and all following columns to desktop N                                                                               |

## Changes in this fork

Personal fork of [peterfajdiga/karousel](https://github.com/peterfajdiga/karousel).
Upstream is kept as the `upstream` remote, this fork is `origin`.

### Default shortcuts

Several upstream defaults collide with stock Plasma 6 shortcuts, and since an
existing KDE binding always wins, those actions silently end up with no key at
all. This fork moves them to the maintainer's working set:

| Action                        | Upstream                 | This fork                |
| ----------------------------- | ------------------------ | ------------------------ |
| `focus-left`                  | `Meta+A`                 | `Meta+Left`              |
| `focus-down`                  | `Meta+S`                 | `Meta+Ctrl+J`            |
| `focus-up`                    | `Meta+W`                 | `Meta+Ctrl+K`            |
| `focus-right`                 | `Meta+D`                 | `Meta+Right`             |
| `focus-N` (N = 1..9)          | `Meta+N`                 | `Meta+Ctrl+N`            |
| `cycle-preset-widths`         | `Meta+R`                 | `Meta+Ctrl+W`            |
| `cycle-preset-widths-reverse` | `Meta+Shift+R`           | `Meta+Ctrl+Shift+W`      |
| `window-move-left`            | `Meta+Shift+A`           | `Meta+Shift+Left`        |
| `window-move-right`           | `Meta+Shift+D`           | `Meta+Shift+Right`       |

The arrow bindings (`Meta+Left`/`Right` and `Meta+Shift+Left`/`Right`) are not
free on a stock KDE setup: they collide with `Window Quick Tile Left`/`Right`
and `Window to Previous`/`Next Screen`. The working setup clears those KDE
shortcuts so Karousel gets the arrows; the vim-style bindings
(`Meta+Ctrl+H`/`L` and `Meta+Shift+A`/`D`) can be kept as alternates in System
Settings.

`column-width-increase`/`decrease` keep `Meta+Ctrl++` / `Meta+Ctrl+-` — note
that `+` requires Shift on most layouts, so on a regular keyboard only the
numpad `+` and `cycle-preset-widths` are practical ways to widen a column.

### Focus follows the window in view (touchpad gestures)

Upstream only re-focuses after a gesture if the focused window is not visible at
all, so after scrolling to a window in the middle of the screen the focus stayed
on a window which was barely visible. Leaving the desktop and coming back then
restored that stale focus, which also dragged the scroll position back to it.

With `gestureScrollFocus` (enabled by default, `Touchpad scrolling` section of
the settings) a finished gesture focuses the visible window whose center is the
closest to the center of the screen — no need for the window to be entirely in
view, a wide window which is only partially visible still wins over a narrow one
at the edge. On a tie the already focused window stays, so the focus doesn't
flicker between two equally distant windows. The window is then scrolled entirely
into view, exactly as if it had been clicked — even when it was already focused,
which is the common case and used to leave it partially off-screen. Gestures
which don't scroll don't touch the focus, and neither do gestures made while a
floating window is active — it keeps the focus and the gesture only scrolls the
tiled windows behind it.

### Minimum window height is respected
Upstream splits a column evenly without looking at the clients' minimum heights
(`// TODO: respect min height` in `src/lib/layout/Column.ts`), so a window with
a large minimum (system settings, some GTK apps) would stick while being resized
and could overflow the bottom of the tiling area. This fork:

- clamps the divider between two windows in a column, so resizing stops when
  either of them reaches its minimum instead of the neighbor being pushed below
  it (`Column.adjustWindowHeight`),
- hands the window with a large minimum its minimum height when a column is
  rearranged, and splits the rest evenly among the other windows
  (`Column.distributeHeights`),
- shrinks the windows proportionally when the minimums of all windows in a
  column don't fit into the tiling area at all, instead of overflowing it.

With no minimum heights declared (the usual case) the layout is identical to
upstream.

### Floating by default

Some applications misbehave when Karousel tiles them automatically. The
`Behavior` tab has an "Open new windows floating by default" checkbox: when
enabled, a new window is tiled only if a window rule explicitly says
`"tile": true` (`kfind` and the JetBrains dialogs in the default rules still
tile). Everything else opens floating and can be tiled manually with the
toggle-floating shortcut. Configuration changes need a script restart; already
open windows are re-evaluated then too.

> **Reloading the script breaks touchpad gestures.** KWin 6.3's `SwipeGestureHandler`
> has an empty destructor and never unregisters its gesture, so after
> `unloadScript` + `loadDeclarativeScript` the gesture registry is left with a
> dangling pointer and swipes stop working until KWin restarts. Install changes
> take effect after a re-login, not after a D-Bus reload (`karousel-toolbox`
> prints a warning about it).

### Group windows of the same class into stacks

The `Behavior` tab has a "Group windows of the same class into stacks"
checkbox. Together with "Stack columns by default" it makes a window that
becomes tiled join an existing stacked column of the same application class
(`resourceClass`) instead of opening a new column. The last focused matching
column wins, otherwise the rightmost one. A column unstacked with the
toggle-stacked shortcut is left alone. This applies when a window opens tiled,
when it is tiled manually, and when "Tile all floating windows" runs it; it
needs a script restart like every other setting.

The setting only applies to windows that become tiled after it is enabled. To
group windows that are already open, use `windows-group-same-class`
(`Meta+Shift+X` by default). It scans all tiled windows on
the current desktop, left to right and top to bottom, and for every class with
two or more windows moves all of them into the column of the first one, in scan
order. Columns that become empty disappear and the target column is forced into
stacked mode. It ignores both grouping settings and the current stacked state.

`windows-group-focused-class` is the single-class variant (`Meta+Alt+X` by
default): focus a tiled window and it moves
every tiled window of that class on the current desktop into the focused
window's column, appends them below the existing ones in desktop scan order and
stacks the column. Other columns are untouched, emptied columns disappear, and
a floating focus or an empty class does nothing.

### Stacked columns show every window's top strip

The focused window of a stacked column is drawn last in the cascade, at the
bottom slot and on top of the others. Every other window keeps its position in
the stack order and peeks out above it, which exposes its top strip: the title
bar for windows with server-side decorations, the top of the client area (for
example the tab bar) for client-side-decorated apps like Firefox. Changing the
focus inside the stack moves the newly focused window to the bottom slot and
re-cascades the column.

### Cycle focus inside a stack

`focus-stack-next` (`Meta+Tab`) and `focus-stack-previous`
(`Meta+Shift+Tab`) flip through the windows of the focused column when it is
stacked: forward goes top to bottom and wraps to the first window, backward
does the opposite. The newly focused window becomes the front card of the
cascade. In a non-stacked column or a single-window column the shortcuts do
nothing. A floating window has no stack either; a floating dialog is handled
like its parent window, exactly as the other focus shortcuts do.

### Install

```bash
./install.sh            # build (lint + tests + tsc), install into ~/.local/share/kwin/scripts, enable in kwinrc
./install.sh --no-build # install ./package as is (needs package/contents/code/main.js)
./install.sh --toolbox  # also install bin/karousel-toolbox into ~/.local/bin

./uninstall.sh                     # remove the package and disable it in kwinrc
./uninstall.sh --forget-shortcuts  # also drop the karousel-* keybindings (backed up first)
```

Both scripts only touch `~/.local/share/kwin/scripts`, `~/.config/kwinrc` and (with
`--forget-shortcuts`) `kglobalshortcutsrc`; they never talk to a running KWin, so
nothing happens until the next re-login. The raw targets are `make install`,
`make uninstall` and `make package` (release tarball).

`bin/karousel-toolbox` is a wrapper used to manage the script on a live session:
`install` (with backups of `kwinrc`/`kglobalshortcutsrc`), `uninstall`
(`--keep-shortcuts`, `--forget-shortcuts`, `--restore-config`), `status`,
`restore`, `config show|set`, `gesture on|off`, `shortcuts [--all|--free]`.
Install it once with:

```bash
make toolbox            # copies it to ~/.local/bin/karousel-toolbox
```

Note that the toolbox reloads the script through D-Bus after installing, which
breaks touchpad gestures until KWin restarts (see the note above); it prints a
warning about that.
