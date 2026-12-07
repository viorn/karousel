tests.register("Stacked column next to wide column", 20, () => {
    const config = getDefaultConfig();
    const { qtMock, workspaceMock, world } = init(config);

    const nStacked = 5;
    const stackedClients = workspaceMock.createClients(nStacked);
    for (let i = 1; i < nStacked; i++) {
        workspaceMock.activeWindow = stackedClients[i];
        qtMock.fireShortcut("karousel-window-move-left");
    }
    qtMock.fireShortcut("karousel-column-toggle-stacked");

    const [otherClient] = workspaceMock.createClients(1);
    qtMock.fireShortcut("karousel-column-width-maximize");

    workspaceMock.activeWindow = stackedClients[0];
    qtMock.fireShortcut("karousel-column-width-maximize");

    function getStackedColumnLeft() {
        // the focused window is cascaded last in this fork, so the column edges
        // have to be derived from every window instead of relying on the order
        return Math.min(...stackedClients.map(client => client.getActualFrameGeometry().x));
    }
    function getStackedColumnRight() {
        return Math.max(...stackedClients.map(client => rectRight(client.getActualFrameGeometry())));
    }
    function getStackedColumnWidth() {
        return getStackedColumnRight() - getStackedColumnLeft();
    }

    const stackedColumnWidth = getStackedColumnWidth();
    Assert.equal(stackedColumnWidth, tilingArea.width);

    workspaceMock.activeWindow = otherClient;

    Assert.equal(getStackedColumnWidth(), stackedColumnWidth, { message: "Stacked column width changed" });
    Assert.assert(
        getStackedColumnRight() + gapH <= otherClient.getActualFrameGeometry().x,
        { message: `Stacked column (right edge: ${getStackedColumnRight()}) overlaps the other column (left edge: ${otherClient.getActualFrameGeometry().x})` },
    );
});
