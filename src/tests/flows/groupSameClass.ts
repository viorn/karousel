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
    workspaceMock.createWindows(firefox3); // the unstacked column does not match, a new column opens after it
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2], [firefox3], [terminal]], true);

    const firefox4 = makeClient("firefox");
    workspaceMock.createWindows(firefox4); // last focused column matches
    Assert.grid(
        config,
        tilingArea,
        100,
        [[firefox1, firefox2], [firefox3, firefox4], [terminal]],
        true,
        [1],
    );

    workspaceMock.activeWindow = terminal;
    const firefox5 = makeClient("firefox");
    workspaceMock.createWindows(firefox5); // last focused does not match, rightmost does
    Assert.grid(
        config,
        tilingArea,
        100,
        [[firefox1, firefox2], [firefox3, firefox4, firefox5], [terminal]],
        true,
        [1],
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