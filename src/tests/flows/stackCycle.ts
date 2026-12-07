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

tests.register("Stack cycle does nothing for a single-window stack", 1, () => {
    const config = getDefaultConfig();
    config.stackColumnsByDefault = true; // a lone window still counts as stacked then
    const { qtMock, workspaceMock } = init(config);

    const [only] = workspaceMock.createClients(1);
    let activations = 0;
    workspaceMock.windowActivated.connect(() => activations++);

    qtMock.fireShortcut("karousel-focus-stack-next");
    qtMock.fireShortcut("karousel-focus-stack-previous");

    Assert.assert(workspaceMock.activeWindow === only, {
        message: "a single-window stack must keep the focus",
    });
    Assert.equal(activations, 0, {
        message: "a single-window stack must not re-activate the window",
    });
});
