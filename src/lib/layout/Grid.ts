class Grid {
    public readonly desktop: Desktop;
    public readonly config: LayoutConfig;
    public readonly focusPasser: FocusPassing.Passer;
    private readonly columns: LinkedList<Column>;
    private lastFocusedColumn: Column|null;
    private width: number;
    private userResize: boolean; // is any part of the grid being resized by the user
    private readonly userResizeFinishedDelayer: Delayer;

    constructor(desktop: Desktop, config: LayoutConfig, focusPasser: FocusPassing.Passer) {
        this.desktop = desktop;
        this.config = config;
        this.focusPasser = focusPasser;
        this.columns = new LinkedList();
        this.lastFocusedColumn = null;
        this.width = 0;
        this.userResize = false;
        this.userResizeFinishedDelayer = new Delayer(50, () => {
            // this delay prevents windows' contents from freezing after resizing
            this.desktop.onLayoutChanged();
            this.desktop.autoAdjustScroll();
            this.desktop.arrange();
        });
    }

    public moveColumn(column: Column, leftColumn: Column|null) {
        if (column === leftColumn) {
            return;
        }
        const movedLeft = leftColumn === null ? true : column.isToTheRightOf(leftColumn);
        const firstMovedColumn = movedLeft ? column : this.getRightColumn(column);
        this.columns.move(column, leftColumn);
        this.columnsSetX(firstMovedColumn);
        this.desktop.onLayoutChanged();
        this.desktop.autoAdjustScroll();
    }

    public moveColumnLeft(column: Column) {
        this.columns.moveBack(column);
        this.columnsSetX(column);
        this.desktop.onLayoutChanged();
        this.desktop.autoAdjustScroll();
    }

    public moveColumnRight(column: Column) {
        const rightColumn = this.columns.getNext(column);
        if (rightColumn === null) {
            return;
        }
        this.moveColumnLeft(rightColumn);
    }

    public getWidth() {
        return this.width;
    }

    public isUserResizing() {
        return this.userResize;
    }

    public getLeftColumn(column: Column) {
        return this.columns.getPrev(column);
    }

    public getRightColumn(column: Column) {
        return this.columns.getNext(column);
    }

    public getFirstColumn() {
        return this.columns.getFirst();
    }

    public getLastColumn() {
        return this.columns.getLast();
    }

    public getColumnAtIndex(i: number) {
        return this.columns.getItemAtIndex(i);
    }

    public getLastFocusedColumn() {
        if (this.lastFocusedColumn === null || this.lastFocusedColumn.grid !== this) {
            return null;
        }
        return this.lastFocusedColumn;
    }

    public getLastFocusedWindow() {
        const lastFocusedColumn = this.getLastFocusedColumn();
        if (lastFocusedColumn === null) {
            return null;
        }
        return lastFocusedColumn.getFocusTaker();
    }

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

    private columnsSetX(firstMovedColumn: Column|null) {
        const lastUnmovedColumn = firstMovedColumn === null ? this.columns.getLast() : this.columns.getPrev(firstMovedColumn);
        let x = lastUnmovedColumn === null ? 0 : lastUnmovedColumn.getRight() + this.config.gapsInnerHorizontal;
        if (firstMovedColumn !== null) {
            for (const column of this.columns.iteratorFrom(firstMovedColumn)) {
                column.gridX = x;
                x += column.getWidth() + this.config.gapsInnerHorizontal;
            }
        }
        this.width = x - this.config.gapsInnerHorizontal;
    }

    public getLeftmostVisibleColumn(visibleRange: Range) {
        for (const column of this.columns.iterator()) {
            if (Range.contains(visibleRange, column)) {
                return column;
            }
        }
        return null;
    }

    public getRightmostVisibleColumn(visibleRange: Range) {
        let last = null;
        for (const column of this.columns.iterator()) {
            if (Range.contains(visibleRange, column)) {
                last = column;
            } else if (last !== null) {
                break;
            }
        }
        return last;
    }

    public *getVisibleColumns(visibleRange: Range) {
        for (const column of this.columns.iterator()) {
            if (Range.contains(visibleRange, column)) {
                yield column;
            }
        }
    }

    // The column the user is most likely looking at: the visible column whose center is the
    // closest to the center of the visible area. On a tie, the last focused column wins, so that
    // the focus doesn't wander when the visible area is exactly between two columns. When the
    // view is scrolled all the way to an edge, the tie is instead resolved towards the edge, so
    // that two equally wide windows filling the screen don't keep the focus away from the
    // leftmost (or rightmost) window.
    public getColumnInView(visibleRange: Range, tieBreak: "last-focused" | "leftmost" | "rightmost" = "last-focused") {
        const visibleCenter = Range.center(visibleRange);
        const lastFocusedColumn = this.getLastFocusedColumn();
        let columnInView: Column|null = null;
        let smallestDistance = Infinity;
        for (const column of this.columns.iterator()) {
            if (!Range.overlaps(visibleRange, column)) {
                continue;
            }
            const distance = Math.abs(Range.center(column) - visibleCenter);
            if (distance > smallestDistance) {
                continue;
            }
            if (distance === smallestDistance) {
                if (tieBreak === "leftmost") {
                    continue; // the iteration goes left to right, so the first column wins
                }
                if (tieBreak === "last-focused" && column !== lastFocusedColumn) {
                    continue;
                }
            }
            columnInView = column;
            smallestDistance = distance;
        }
        return columnInView;
    }

    public arrange(x: number, visibleRange: Range) {
        for (const column of this.columns.iterator()) {
            column.arrange(x, visibleRange, this.userResize);
            x += column.getWidth() + this.config.gapsInnerHorizontal;
        }

        const focusedWindow = this.getLastFocusedWindow();
        if (focusedWindow !== null) {
            focusedWindow.client.ensureTransientsVisible(this.desktop.clientArea);
        }
    }

    public onColumnAdded(column: Column, leftColumn: Column|null) {
        if (leftColumn === null) {
            this.columns.insertStart(column);
        } else {
            this.columns.insertAfter(column, leftColumn);
        }
        this.columnsSetX(column);
        this.desktop.onLayoutChanged();
        this.desktop.autoAdjustScroll();
    }

    public onColumnRemoved(column: Column, passFocus: FocusPassing.Type) {
        const isLastColumn = this.columns.length() === 1;
        const rightColumn = this.getRightColumn(column);
        const columnToFocus = isLastColumn ? null : this.getLeftColumn(column) ?? rightColumn;
        if (column === this.lastFocusedColumn) {
            this.lastFocusedColumn = columnToFocus;
        }

        this.columns.remove(column);
        this.columnsSetX(rightColumn);

        this.desktop.onLayoutChanged();
        if (columnToFocus !== null) {
            switch (passFocus) {
            case FocusPassing.Type.Immediate:
                columnToFocus.getWindowToFocus().focus();
                return;
            case FocusPassing.Type.OnUnfocus:
                this.focusPasser.request(columnToFocus.getWindowToFocus().client.kwinClient);
                return;
            }
        }
        this.desktop.autoAdjustScroll();
    }

    public onColumnWidthChanged(column: Column) {
        const rightColumn = this.columns.getNext(column);
        this.columnsSetX(rightColumn);
        this.desktop.onLayoutChanged();
        if (!this.userResize) {
            this.desktop.autoAdjustScroll();
        }
    }

    public onColumnFocused(column: Column, window: Window) {
        const lastFocusedColumn = this.getLastFocusedColumn();
        if (lastFocusedColumn !== null) {
            lastFocusedColumn.restoreToTiled(window);
        }
        this.lastFocusedColumn = column;
        this.desktop.scrollToColumn(column, false);
    }

    public onScreenSizeChanged() {
        for (const column of this.columns.iterator()) {
            column.updateWidth();
            column.resizeWindows();
        }
    }

    public onUserResizeStarted() {
        this.userResize = true;
    }

    public onUserResizeFinished() {
        this.userResize = false;
        this.userResizeFinishedDelayer.run();
    }

    public evacuateTail(targetGrid: Grid, startColumn: Column) {
        for (const column of this.columns.iteratorFrom(startColumn)) {
            column.moveToGrid(targetGrid, targetGrid.getLastColumn());
        }
    }

    public evacuate(targetGrid: Grid) {
        for (const column of this.columns.iterator()) {
            column.moveToGrid(targetGrid, targetGrid.getLastColumn());
        }
    }

    public destroy() {
        this.userResizeFinishedDelayer.destroy();
    }
}
