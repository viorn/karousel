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
