tests.register("Stacked", 5, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock, world } = init(config);

    const [leftTop, leftBottom, rightTop, rightBottom] = workspaceMock.createClients(4);
    const grid = [[leftTop, leftBottom], [rightTop, rightBottom]];
    workspaceMock.activeWindow = rightBottom;
    qtMock.fireShortcut("karousel-window-move-left");
    workspaceMock.activeWindow = leftBottom;
    qtMock.fireShortcut("karousel-window-move-left");
    Assert.grid(config, tilingArea, 100, grid, true);

    qtMock.fireShortcut("karousel-column-toggle-stacked");
    Assert.grid(config, tilingArea, 100, grid, true, [0]);

    qtMock.fireShortcut("karousel-focus-up");
    Assert.grid(config, tilingArea, 100, grid, true, [0]);

    qtMock.fireShortcut("karousel-focus-down");
    Assert.grid(config, tilingArea, 100, grid, true, [0]);

    qtMock.fireShortcut("karousel-window-move-up");
    Assert.grid(config, tilingArea, 100, [[leftBottom, leftTop], [rightTop, rightBottom]], true, [0]);

    qtMock.fireShortcut("karousel-window-move-down");
    Assert.grid(config, tilingArea, 100, grid, true, [0]);

    qtMock.fireShortcut("karousel-column-toggle-stacked");
    Assert.grid(config, tilingArea, 100, grid, true);
});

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

tests.register("Stacked keeps its width on a delayed geometry echo", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const [first, second] = workspaceMock.createClients(2);
    workspaceMock.activeWindow = second;
    qtMock.fireShortcut("karousel-window-move-left");
    Assert.grid(config, tilingArea, 100, [[first, second]], true);

    const preStackGeometry = first.getActualFrameGeometry();

    qtMock.fireShortcut("karousel-column-toggle-stacked");
    Assert.grid(config, tilingArea, 100, [[first, second]], true, [0]);

    // KWin delivers frameGeometryChanged asynchronously; re-fire the event that
    // the stacking arrange produced, now that the doer guard is no longer active.
    first.frameGeometryChanged.fire(preStackGeometry);
    Assert.grid(config, tilingArea, 100, [[first, second]], true, [0], {
        message: "a delayed echo of our own arrange must not shrink the column",
    });
});
