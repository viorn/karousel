tests.register("Save state to rule: floating window", 1, () => {
    const config = getDefaultConfig();
    config.floatingByDefault = true;
    const { qtMock, workspaceMock, world } = init(config);

    const [kwinClient] = workspaceMock.createClientsWithWidths(300);
    Assert.notTiledClient(getClientManager(world), kwinClient, { message: "the window must float before saving" });

    qtMock.fireShortcut("karousel-save-state-to-rule");

    Assert.equal(savedWindowRules.length, 1, { message: "saving the state must persist the rules" });

    const rules: WindowRule[] = JSON.parse(savedWindowRules[0]);
    const classRules = rules.filter(rule => WindowRules.matchesClass(rule.class, "app"));
    Assert.equal(classRules.length, 1, { message: "exactly one rule for the window class" });
    Assert.equal(classRules[0].tile, false, { message: "a floating window must be saved as floating" });
    Assert.assert(!("width" in classRules[0]), { message: "a floating window must not save a width" });

    Assert.assert(runLog.includes("notification: Window rule saved"), { message: "the user must be notified" });
});

tests.register("Save state to rule: tiled window", 1, () => {
    const config = getDefaultConfig();
    config.floatingByDefault = true;
    const { qtMock, workspaceMock, world } = init(config);

    const [kwinClient] = workspaceMock.createClientsWithWidths(300);
    qtMock.fireShortcut("karousel-window-toggle-floating");
    Assert.tiledClient(getClientManager(world), kwinClient, { message: "the window must be tiled before saving" });

    qtMock.fireShortcut("karousel-save-state-to-rule");
    Assert.equal(savedWindowRules.length, 1, { message: "saving the state must persist the rules" });

    const rules: WindowRule[] = JSON.parse(savedWindowRules[0]);
    const classRules = rules.filter(rule => WindowRules.matchesClass(rule.class, "app"));
    Assert.equal(classRules.length, 1, { message: "exactly one rule for the window class" });
    Assert.equal(classRules[0].tile, true, { message: "a tiled window must be saved as tiled" });
    Assert.equal(classRules[0].width, 300, { message: "a tiled window must save its column width" });

    // a new window of the same class must be tiled with the saved width
    const [secondClient] = workspaceMock.createClientsWithWidths(120);
    Assert.tiledClient(getClientManager(world), secondClient, { message: "a new window of the saved class must tile" });
    Assert.equal(secondClient.getActualFrameGeometry().width, 300, { message: "a new window must use the saved width" });

    // saving again must update the rule in place, never append a duplicate
    qtMock.fireShortcut("karousel-save-state-to-rule");
    Assert.equal(savedWindowRules.length, 2, { message: "the second save must persist the rules again" });
    const updatedRules: WindowRule[] = JSON.parse(savedWindowRules[1]);
    const updatedClassRules = updatedRules.filter(rule => WindowRules.matchesClass(rule.class, "app"));
    Assert.equal(updatedClassRules.length, 1, { message: "saving twice must not duplicate the rule" });
    Assert.equal(updatedRules.length, rules.length, { message: "saving twice must not grow the rule list" });
});

tests.register("Save state to rule: updates an existing rule", 1, () => {
    const config = getDefaultConfig();
    config.floatingByDefault = true;
    const { qtMock, workspaceMock, world } = init(config);

    const originalRules: WindowRule[] = JSON.parse(config.windowRules);
    const kfindRule = originalRules.find(rule => WindowRules.matchesClass(rule.class, "kfind"));
    Assert.assert(kfindRule !== undefined, { message: "the default config must have a kfind rule" });

    const kwinClient = new MockKwinClient();
    kwinClient.resourceClass = "kfind";
    kwinClient.caption = "Find files";
    workspaceMock.createWindows(kwinClient);
    Assert.tiledClient(getClientManager(world), kwinClient, { message: "the kfind rule must tile the window" });

    qtMock.fireShortcut("karousel-window-toggle-floating");
    Assert.notTiledClient(getClientManager(world), kwinClient, { message: "the window must float before saving" });

    qtMock.fireShortcut("karousel-save-state-to-rule");

    const rules: WindowRule[] = JSON.parse(savedWindowRules[0]);
    Assert.equal(rules.length, originalRules.length, { message: "an existing rule must be updated, not appended" });
    const updatedKfindRule = rules.find(rule => WindowRules.matchesClass(rule.class, "kfind"));
    Assert.assert(updatedKfindRule !== undefined, { message: "the kfind rule must stay in the list" });
    Assert.equal(updatedKfindRule!.class, kfindRule!.class, { message: "the rule pattern must be preserved" });
    Assert.equal(updatedKfindRule!.tile, false, { message: "the rule must follow the current window state" });
});
