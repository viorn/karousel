tests.register("Gesture scroll focus", 15, () => {
    const config = getDefaultConfig();
    config.gestureScroll = true;
    config.gestureScrollFocus = true;
    config.gestureScrollStep = 1; // scroll by pixels, so the amounts below are easy to read

    // Scrolling to a window focuses it, even if the previously focused window is still visible
    {
        const { qtMock, workspaceMock, world } = init(config);
        const [client1, client2, client3] = workspaceMock.createClientsWithWidths(384, 768, 384);
        qtMock.fireShortcut("karousel-focus-start"); // client1 focused, scrolled to the left edge
        Assert.assert(workspaceMock.activeWindow === client1);
        Assert.equal(client1.getActualFrameGeometry().x, tilingArea.x);

        // 50% | 100% | 50%, gesturing so that only the middle (100%) window is in view
        world.gestureScroll(392);
        world.gestureScrollFinish();
        Assert.equal(client2.getActualFrameGeometry().x, tilingArea.x);
        Assert.assert(workspaceMock.activeWindow === client2);

        // gesturing back to the left edge focuses the leftmost window
        world.gestureScroll(-392);
        world.gestureScrollFinish();
        Assert.equal(client1.getActualFrameGeometry().x, tilingArea.x);
        Assert.assert(workspaceMock.activeWindow === client1);
    }

    // At the left edge the leftmost window wins, even when the wide middle window is closer
    // to the center of the screen
    {
        const { qtMock, workspaceMock, world } = init(config);
        const [client1, client2, client3] = workspaceMock.createClientsWithWidths(200, 700, 400);
        Assert.assert(workspaceMock.activeWindow === client3);

        // scrolled to the left edge: client1 is narrow and client2 is centered, but the edge
        // window must stay reachable
        world.gestureScroll(-548);
        world.gestureScrollFinish();
        Assert.assert(workspaceMock.activeWindow === client1);
        Assert.equal(client1.getActualFrameGeometry().x, tilingArea.x);
        Assert.equal(client2.getActualFrameGeometry().x, tilingArea.x + 200 + gapH);
    }

    // When more than one window is in view, the one whose center is the closest to the center of
    // the screen is focused. Client4 is focused (and 100 wide, at the right edge) to
    // start with, so the gesture below moves the view by a single pixel.
    {
        const { qtMock, workspaceMock, world } = init(config);
        const [client1, client2, client3, client4] = workspaceMock.createClientsWithWidths(100, 300, 300, 100);
        Assert.assert(workspaceMock.activeWindow === client4);
        Assert.equal(rectRight(client4.getActualFrameGeometry()), rectRight(tilingArea));

        // scrolled almost to the right edge, the three rightmost windows are in view
        world.gestureScroll(-1);
        world.gestureScrollFinish();
        Assert.assert(workspaceMock.activeWindow === client3);

        // scrolled to the left edge, the three leftmost windows are in view
        world.gestureScroll(-55);
        world.gestureScrollFinish();
        Assert.equal(client1.getActualFrameGeometry().x, tilingArea.x);
        Assert.assert(workspaceMock.activeWindow === client1, { message: "at the left edge the leftmost window should be focused" });
    }

    // Two equally distant windows are in view: the focus doesn't wander
    {
        const { qtMock, workspaceMock, world } = init(config);
        const [client1, client2, client3, client4] = workspaceMock.createClientsWithWidths(152, 300, 300, 100);
        Assert.assert(workspaceMock.activeWindow === client4);
        Assert.equal(rectRight(client4.getActualFrameGeometry()), rectRight(tilingArea));

        // scrolled just past the middle between the two equally wide windows, client3 is closer
        world.gestureScroll(-27);
        world.gestureScrollFinish();
        Assert.assert(workspaceMock.activeWindow === client3);

        // the very middle: equally distant, so the focused window stays
        world.gestureScroll(-1);
        world.gestureScrollFinish();
        Assert.assert(workspaceMock.activeWindow === client3, { message: "client2 and client3 are equally distant, the focus should stay on client3" });

        // one pixel further and client2 is closer already
        world.gestureScroll(-1);
        world.gestureScrollFinish();
        Assert.assert(workspaceMock.activeWindow === client2);
    }

    // Columns as wide as the screen: the one whose center is the closest to the center of the
    // screen is focused
    {
        const { qtMock, workspaceMock, world } = init(config);
        const [client1, client2] = workspaceMock.createClientsWithWidths(768, 768);
        Assert.assert(workspaceMock.activeWindow === client2);
        Assert.equal(client1.getActualFrameGeometry().x, tilingArea.x - 776);

        world.gestureScroll(-400);
        world.gestureScrollFinish();
        Assert.assert(workspaceMock.activeWindow === client1);

        world.gestureScroll(-176);
        world.gestureScrollFinish();
        Assert.assert(workspaceMock.activeWindow === client1);

        world.gestureScroll(776);
        world.gestureScrollFinish();
        Assert.assert(workspaceMock.activeWindow === client2);
    }

    // The window in view is scrolled entirely into view even when it's already focused
    {
        const { qtMock, workspaceMock, world } = init(config);
        const [client1, client2, client3] = workspaceMock.createClientsWithWidths(384, 768, 384);
        qtMock.fireShortcut("karousel-focus-2"); // client2 focused and entirely visible
        Assert.equal(client2.getActualFrameGeometry().x, tilingArea.x);

        // scrolled 100 pixels to the right, client2 is still the closest to the center, but is cut
        world.gestureScroll(100);
        world.gestureScrollFinish();
        Assert.assert(workspaceMock.activeWindow === client2);
        Assert.equal(client2.getActualFrameGeometry().x, tilingArea.x, { message: "the focused window should be scrolled back into view" });
    }

    // A gesture which doesn't scroll doesn't change the focus
    {
        const { qtMock, workspaceMock, world } = init(config);
        const [client1, client2, client3] = workspaceMock.createClientsWithWidths(384, 768, 384);
        qtMock.fireShortcut("karousel-focus-start");
        Assert.assert(workspaceMock.activeWindow === client1);

        world.gestureScrollFinish();
        Assert.assert(workspaceMock.activeWindow === client1);
    }

    // A gesture doesn't steal the focus from a floating window
    {
        const { qtMock, workspaceMock, world } = init(config);
        const [client1, client2, client3] = workspaceMock.createClientsWithWidths(384, 768, 384);
        qtMock.fireShortcut("karousel-focus-start");
        Assert.assert(workspaceMock.activeWindow === client1);

        qtMock.fireShortcut("karousel-window-toggle-floating");
        Assert.assert(workspaceMock.activeWindow === client1);

        world.gestureScroll(392);
        world.gestureScrollFinish();
        Assert.assert(workspaceMock.activeWindow === client1, { message: "the focus should stay on the floating window" });
    }
});

tests.register("Gesture scroll focus at the left edge", 10, () => {
    const config = getDefaultConfig();
    config.gestureScroll = true;
    config.gestureScrollFocus = true;
    config.gestureScrollStep = 1;
    const { qtMock, workspaceMock, world } = init(config);

    // Two equally wide windows fill the screen at the left edge. The focus is on the right one,
    // so a tie-break by the focused column would keep the focus away from the edge.
    const [client1, client2] = workspaceMock.createClientsWithWidths(380, 380, 380);
    qtMock.fireShortcut("karousel-focus-2"); // client2 focused at the right edge
    Assert.assert(workspaceMock.activeWindow === client2);

    world.gestureScroll(-1000); // all the way to the left edge
    world.gestureScrollFinish();
    Assert.equal(client1.getActualFrameGeometry().x, tilingArea.x);
    Assert.assert(workspaceMock.activeWindow === client1, { message: "at the left edge the leftmost window should be focused" });
});

tests.register("Gesture scroll focus at the right edge", 10, () => {
    const config = getDefaultConfig();
    config.gestureScroll = true;
    config.gestureScrollFocus = true;
    config.gestureScrollStep = 1;
    const { qtMock, workspaceMock, world } = init(config);

    // Two equally wide windows fill the screen at the right edge. The focus is on the left one,
    // so a tie-break by the focused column would keep the focus away from the edge.
    const [, client2, client3] = workspaceMock.createClientsWithWidths(380, 380, 380);
    qtMock.fireShortcut("karousel-focus-1"); // scrolled to the left edge
    qtMock.fireShortcut("karousel-focus-2"); // client2 focused, still at the left edge
    Assert.assert(workspaceMock.activeWindow === client2);

    world.gestureScroll(1000); // all the way to the right edge
    world.gestureScrollFinish();
    Assert.equal(rectRight(client3.getActualFrameGeometry()), rectRight(tilingArea));
    Assert.assert(workspaceMock.activeWindow === client3, { message: "at the right edge the rightmost window should be focused" });
});

tests.register("Gesture scroll focus picks a narrow window at the left edge", 10, () => {
    const config = getDefaultConfig();
    config.gestureScroll = true;
    config.gestureScrollFocus = true;
    config.gestureScrollStep = 1;
    const { workspaceMock, world } = init(config);

    // The leftmost window is narrow, so the center rule would focus the wide middle window
    // instead. At the very left edge the edge window must win regardless.
    const [client1, , client3] = workspaceMock.createClientsWithWidths(60, 500, 400);
    Assert.assert(workspaceMock.activeWindow === client3, { message: "sanity check: the rightmost window starts focused" });

    world.gestureScroll(-1000);
    world.gestureScrollFinish();
    Assert.assert(workspaceMock.activeWindow === client1, { message: "the narrow leftmost window should be focused at the left edge" });
});

tests.register("Gesture scroll focus picks a narrow window at the right edge", 10, () => {
    const config = getDefaultConfig();
    config.gestureScroll = true;
    config.gestureScrollFocus = true;
    config.gestureScrollStep = 1;
    const { qtMock, workspaceMock, world } = init(config);

    // The rightmost window is narrow, so the center rule would focus the wide middle window
    // instead. At the very right edge the edge window must win regardless.
    const [client1, , client3] = workspaceMock.createClientsWithWidths(400, 500, 60);
    qtMock.fireShortcut("karousel-focus-1"); // client1 focused and scrolled to the left edge
    Assert.assert(workspaceMock.activeWindow === client1);

    world.gestureScroll(1000);
    world.gestureScrollFinish();
    Assert.assert(workspaceMock.activeWindow === client3, { message: "the narrow rightmost window should be focused at the right edge" });
});
