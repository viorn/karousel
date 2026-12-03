tests.register("Tile all windows on desktop", 1, () => {
    const config = getDefaultConfig();
    config.floatingByDefault = true;
    const { qtMock, workspaceMock, world } = init(config);

    const [first, second] = workspaceMock.createClients(2);

    const dialog = new MockKwinClient(new MockQmlRect(10, 10, 100, 200), first);
    workspaceMock.createWindows(dialog);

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
        Assert.equal(dialog.tile, null, { message: "A transient dialog must not be tiled" });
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
