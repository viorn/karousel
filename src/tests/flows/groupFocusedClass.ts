function makeFocusedClassClient(resourceClass: string) {
    const client = new MockKwinClient();
    client.resourceClass = resourceClass;
    return client;
}

tests.register("Group focused class gathers into the focused column", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeFocusedClassClient("firefox");
    const konsole = makeFocusedClassClient("konsole");
    const firefox2 = makeFocusedClassClient("firefox");
    workspaceMock.createWindows(firefox1, konsole, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole], [firefox2]], true);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(config, tilingArea, 100, [[konsole], [firefox2, firefox1]], true, [1]);
});

tests.register("Group focused class follows the scan order", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeFocusedClassClient("firefox");
    const firefox2 = makeFocusedClassClient("firefox");
    const konsole = makeFocusedClassClient("konsole");
    const firefox3 = makeFocusedClassClient("firefox");
    workspaceMock.createWindows(firefox1, firefox2, konsole, firefox3);
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2], [konsole], [firefox3]], true);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-window-move-left");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2], [konsole], [firefox3]], true);

    workspaceMock.activeWindow = firefox3;
    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(
        config,
        tilingArea,
        100,
        [[konsole], [firefox3, firefox1, firefox2]],
        true,
        [1],
    );
});

tests.register("Group focused class appends below the same class in the target column", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeFocusedClassClient("firefox");
    const konsole = makeFocusedClassClient("konsole");
    const firefox2 = makeFocusedClassClient("firefox");
    workspaceMock.createWindows(firefox1, konsole, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole], [firefox2]], true);

    workspaceMock.activeWindow = konsole;
    qtMock.fireShortcut("karousel-window-move-right");
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2, konsole]], true);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(config, tilingArea, 100, [[firefox2, konsole, firefox1]], true, [0]);
});

tests.register("Group focused class keeps the class members already in the target column", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeFocusedClassClient("firefox");
    const firefox2 = makeFocusedClassClient("firefox");
    const konsole = makeFocusedClassClient("konsole");
    workspaceMock.createWindows(firefox1, firefox2, konsole);
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2], [konsole]], true);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-window-move-left");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2], [konsole]], true);

    workspaceMock.activeWindow = firefox1;
    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(config, tilingArea, 100, [[firefox1, firefox2], [konsole]], true, [0]);
});

tests.register("Group focused class skips an empty resource class", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const unknown1 = makeFocusedClassClient("");
    const unknown2 = makeFocusedClassClient("  ");
    workspaceMock.createWindows(unknown1, unknown2);
    Assert.grid(config, tilingArea, 100, [[unknown1], [unknown2]], true);

    workspaceMock.activeWindow = unknown1;
    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(config, tilingArea, 100, [[unknown1], [unknown2]], true);
});

tests.register("Group focused class does nothing for a floating focus", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeFocusedClassClient("firefox");
    const firefox2 = makeFocusedClassClient("firefox");
    const konsole = makeFocusedClassClient("konsole");
    workspaceMock.createWindows(firefox1, firefox2, konsole);
    Assert.grid(config, tilingArea, 100, [[firefox1], [firefox2], [konsole]], true);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-window-toggle-floating");
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole]], true);

    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole]], true);
});

tests.register("Group focused class does nothing for a single-window class", 1, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock } = init(config);

    const firefox = makeFocusedClassClient("firefox");
    const konsole = makeFocusedClassClient("konsole");
    workspaceMock.createWindows(firefox, konsole);
    Assert.grid(config, tilingArea, 100, [[firefox], [konsole]], true);

    workspaceMock.activeWindow = firefox;
    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(config, tilingArea, 100, [[firefox], [konsole]], true);
});

tests.register("Group focused class works with stack columns by default", 1, () => {
    const config = getDefaultConfig();
    config.stackColumnsByDefault = true;
    const { qtMock, workspaceMock } = init(config);

    const firefox1 = makeFocusedClassClient("firefox");
    const konsole = makeFocusedClassClient("konsole");
    const firefox2 = makeFocusedClassClient("firefox");
    workspaceMock.createWindows(firefox1, konsole, firefox2);
    Assert.grid(config, tilingArea, 100, [[firefox1], [konsole], [firefox2]], true, [0, 1, 2]);

    workspaceMock.activeWindow = firefox2;
    qtMock.fireShortcut("karousel-windows-group-focused-class");
    Assert.grid(config, tilingArea, 100, [[konsole], [firefox2, firefox1]], true, [0, 1]);
});
