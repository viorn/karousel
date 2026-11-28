tests.register("WindowRuleEnforcer", 1, () => {
    screen = new MockQmlRect(0, 0, 800, 600);
    Workspace = new MockWorkspace();

    const testCases = [
        // floatingByDefault off: upstream behavior
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "unknown", caption: "anything", shouldTile: true },
        { floatingByDefault: false, tiledByDefault: false, resourceClass: "unknown", caption: "anything", shouldTile: false },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "org.kde.plasmashell", caption: "something", shouldTile: false },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "plasmashell", caption: "something", shouldTile: false },
        { floatingByDefault: false, tiledByDefault: false, resourceClass: "org.kde.kfind", caption: "something", shouldTile: true },
        { floatingByDefault: false, tiledByDefault: false, resourceClass: "kfind", caption: "something", shouldTile: true },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "org.kde.kruler", caption: "anything", shouldTile: false },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "kruler", caption: "anything", shouldTile: false },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "zoom", caption: "something", shouldTile: true },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "zoom", caption: "zoom", shouldTile: false },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "jetbrains-idea", caption: "splash", shouldTile: false },
        { floatingByDefault: false, tiledByDefault: true, resourceClass: "jetbrains-idea", caption: "Unstash Changes", shouldTile: true },
        // floatingByDefault on: only explicit tile rules tile
        { floatingByDefault: true, tiledByDefault: true, resourceClass: "unknown", caption: "anything", shouldTile: false },
        { floatingByDefault: true, tiledByDefault: false, resourceClass: "unknown", caption: "anything", shouldTile: false },
        { floatingByDefault: true, tiledByDefault: true, resourceClass: "org.kde.kfind", caption: "something", shouldTile: true },
        { floatingByDefault: true, tiledByDefault: false, resourceClass: "kfind", caption: "something", shouldTile: true },
        { floatingByDefault: true, tiledByDefault: true, resourceClass: "org.kde.plasmashell", caption: "something", shouldTile: false },
        { floatingByDefault: true, tiledByDefault: true, resourceClass: "jetbrains-idea", caption: "splash", shouldTile: false },
        { floatingByDefault: true, tiledByDefault: true, resourceClass: "jetbrains-idea", caption: "Unstash Changes", shouldTile: true },
    ];

    for (const testCase of testCases) {
        const enforcer = new WindowRuleEnforcer(
            JSON.parse(defaultWindowRules),
            { floatingByDefault: testCase.floatingByDefault },
        );
        const kwinClient: any = createKwinClient(testCase.tiledByDefault, testCase.resourceClass, testCase.caption);
        Assert.assert(
            enforcer.shouldTile(kwinClient) === testCase.shouldTile,
            { message: "failed case: " + JSON.stringify(testCase) },
        );
    }

    function createKwinClient(normalWindow: boolean, resourceClass: string, caption: string) {
        return {
            normalWindow: normalWindow,
            transient: false,
            clientGeometry: new MockQmlRect(0, 0, 200, 200),
            managed: true,
            pid: 100,
            moveable: true,
            resizeable: true,
            popupWindow: false,
            minimized: false,
            desktops: [1],
            activities: [1],
            resourceClass: resourceClass,
            caption: caption,
        };
    }
});
