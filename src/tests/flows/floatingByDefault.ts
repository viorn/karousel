tests.register("Floating by default", 1, () => {
    const config = getDefaultConfig();
    config.floatingByDefault = true;
    const { workspaceMock, world } = init(config);

    const normalClient = new MockKwinClient();
    normalClient.caption = "Normal window";
    workspaceMock.createWindows(normalClient);

    const ruleTiledClient = new MockKwinClient();
    ruleTiledClient.resourceClass = "kfind";
    ruleTiledClient.caption = "Find files";
    workspaceMock.createWindows(ruleTiledClient);

    const transientClient = new MockKwinClient(new MockQmlRect(10, 10, 100, 200), normalClient);
    workspaceMock.createWindows(transientClient);

    world.do((clientManager) => {
        Assert.notTiledClient(clientManager, normalClient, { message: "A normal window must float when floatingByDefault is on" });
        Assert.tiledClient(clientManager, ruleTiledClient, { message: "A window matched by an explicit tile rule must still tile" });
        Assert.notTiledClient(clientManager, transientClient, { message: "A transient window must stay floating" });
    });
});
