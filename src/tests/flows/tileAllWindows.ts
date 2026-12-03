tests.register("Tile all windows on desktop", 1, () => {
    const config = getDefaultConfig();
    config.floatingByDefault = true;
    const { qtMock, workspaceMock, world } = init(config);

    const [first, second] = workspaceMock.createClients(2);

    const dialog = new MockKwinClient(new MockQmlRect(10, 10, 100, 200), first);
    workspaceMock.createWindows(dialog);

    // the parent is not a window of the workspace, so the wrapper can't resolve the transient
    const orphanTransient = new MockKwinClient(new MockQmlRect(10, 10, 100, 200), new MockKwinClient());
    workspaceMock.createWindows(orphanTransient);

    const otherDesktopClient = new MockKwinClient();
    otherDesktopClient.desktops = [workspaceMock.desktops[1]];
    workspaceMock.createWindows(otherDesktopClient);

    const otherActivityClient = new MockKwinClient();
    otherActivityClient.activities = ["other-activity"];
    workspaceMock.createWindows(otherActivityClient);

    const minimizedClient = new MockKwinClient();
    workspaceMock.createWindows(minimizedClient);
    minimizedClient.minimized = true;

    const fullScreenClient = new MockKwinClient();
    workspaceMock.createWindows(fullScreenClient);
    fullScreenClient.fullScreen = true;

    qtMock.fireShortcut("karousel-windows-tile-all");

    world.do((clientManager) => {
        Assert.grid(config, tilingArea, 100, [[first], [second]], true);
        Assert.equal(
            clientManager.findTiledWindow(dialog),
            clientManager.findTiledWindow(first),
            { message: "A transient dialog must not get its own tiled window" },
        );
        Assert.notTiledClient(clientManager, orphanTransient, { message: "A transient window must stay floating even if its parent is unknown" });
        Assert.notTiledClient(clientManager, otherDesktopClient, { message: "A window on another desktop must stay floating" });
        Assert.notTiledClient(clientManager, otherActivityClient, { message: "A window on another activity must stay floating" });
        Assert.notTiledClient(clientManager, minimizedClient, { message: "A minimized window must stay minimized and floating" });
        Assert.notTiledClient(clientManager, fullScreenClient, { message: "A fullscreen window must stay floating" });
    });

    qtMock.fireShortcut("karousel-windows-tile-all"); // must be a no-op for already tiled windows

    world.do((clientManager) => {
        Assert.grid(config, tilingArea, 100, [[first], [second]], true);
    });
});

tests.register("Tile all windows on desktop keeps the focused column visible", 1, () => {
    const config = getDefaultConfig();
    config.windowRules = JSON.stringify([{ class: "floatapp", tile: false }]);
    const { qtMock, workspaceMock, world } = init(config);

    const [first, second] = workspaceMock.createClientsWithWidths(300, 300);
    workspaceMock.activeWindow = first;

    const floating = new MockKwinClient(new MockQmlRect(10, 10, 300, 200));
    floating.resourceClass = "floatapp";
    workspaceMock.createWindows(floating);

    qtMock.fireShortcut("karousel-windows-tile-all");

    world.do((clientManager) => {
        Assert.grid(config, tilingArea, 300, [[first], [floating], [second]], false);
        Assert.fullyVisible(first.getActualFrameGeometry(), {
            message: "The focused column must stay visible instead of scrolling to the rightmost column",
        });
        Assert.fullyVisible(floating.getActualFrameGeometry(), {
            message: "The newly tiled window must be visible next to the focused column",
        });
    });
});
