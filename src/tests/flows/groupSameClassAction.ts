function makeClassClient(resourceClass: string) {
    const client = new MockKwinClient();
    client.resourceClass = resourceClass;
    return client;
}

tests.register("Group same class action gathers a class spread over columns", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeClassClient("firefox");
    const konsole = makeClassClient("konsole");
    const firefox2 = makeClassClient("firefox");
    const firefox3 = makeClassClient("firefox");
    workspaceMock.createWindows(firefox1, konsole, firefox2, firefox3);
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole], [firefox2], [firefox3]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2, firefox3], [konsole]], true, [0]);
});

tests.register("Group same class action keeps the scan order", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeClassClient("firefox");
    const firefox2 = makeClassClient("firefox");
    const firefox3 = makeClassClient("firefox");
    const firefox4 = makeClassClient("firefox");
    workspaceMock.createWindows(firefox1, firefox2, firefox3, firefox4);
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2], [firefox3], [firefox4]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2, firefox3, firefox4]], true, [0]);
});

tests.register("Group same class action leaves other classes in a shared column", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeClassClient("firefox");
    const konsole = makeClassClient("konsole");
    const firefox2 = makeClassClient("firefox");
    workspaceMock.createWindows(firefox1, konsole, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole], [firefox2]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2], [konsole]], true, [0]);
});

tests.register("Group same class action keeps windows already in the target column", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeClassClient("firefox");
    const firefox2 = makeClassClient("firefox");
    const firefox3 = makeClassClient("firefox");
    workspaceMock.createWindows(firefox1, firefox2, firefox3);
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2], [firefox3]], true);

    workspaceMock.activeWindow = firefox1;
    qtMock.fireShortcut("karousel-window-move-right"); // firefox2's column is now [firefox2, firefox1]
    Assert.grid(config, tilingArea, 100, [[firefox2, firefox1], [firefox3]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[firefox2, firefox1, firefox3]], true, [0]);
});

tests.register("Group same class action stacks an unstacked column", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeClassClient("firefox");
    const firefox2 = makeClassClient("firefox");
    workspaceMock.createWindows(firefox1, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2]], true);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-window-move-left");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2]], true, [0]);
});

tests.register("Group same class action skips an empty resource class", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const unknown1 = makeClassClient("");
    const unknown2 = makeClassClient("  ");
    workspaceMock.createWindows(unknown1, unknown2);
    Assert.grid(config, tilingArea, 100, [[unknown1], [unknown2]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[unknown1], [unknown2]], true);
});

tests.register("Group same class action is a no-op without a duplicate class", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox = makeClassClient("firefox");
    const konsole = makeClassClient("konsole");
    workspaceMock.createWindows(firefox, konsole);
    Assert.grid(config, tilingArea, 100, [[firefox], [konsole]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[firefox], [konsole]], true);
});

tests.register("Group same class action works with the grouping settings off", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeClassClient("firefox");
    const konsole = makeClassClient("konsole");
    const firefox2 = makeClassClient("firefox");
    workspaceMock.createWindows(firefox1, konsole, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole], [firefox2]], true);

    qtMock.fireShortcut("karousel-windows-group-same-class");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2], [konsole]], true, [0]);
});
