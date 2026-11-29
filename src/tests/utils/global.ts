let Qt: Qt;
let KWin: KWin;
let Workspace: Workspace;
let qmlBase: QmlObject;
let notificationInvalidTiledDesktops: Notification;
let notificationInvalidWindowRules: Notification;
let notificationInvalidPresetWidths: Notification;
let notificationWindowRuleSaved: Notification;
let notificationWindowRuleSaveFailed: Notification;
let moveCursorToFocus: DBusCall;
let saveRules: DBusCall;

let screen: MockQmlRect;
let tilingArea: MockQmlRect;
let gapH: number;
let gapV: number;
let runLog: string[];
// JSON payloads passed to the "save rules" D-Bus helper, most recent last
let savedWindowRules: string[];

function init(config: Config) {
    screen = new MockQmlRect(0, 0, 800, 600);
    tilingArea = new MockQmlRect(
        config.gapsOuterLeft,
        config.gapsOuterTop,
        screen.width - config.gapsOuterLeft - config.gapsOuterRight,
        screen.height - config.gapsOuterTop - config.gapsOuterBottom,
    );
    gapH = config.gapsInnerHorizontal;
    gapV = config.gapsInnerVertical;
    runLog = [];
    savedWindowRules = [];

    const qtMock = new MockQt();
    const workspaceMock = new MockWorkspace();

    Qt = qtMock;
    Workspace = workspaceMock;
    moveCursorToFocus = {
        __brand: "QmlObject",
        arguments: [],
        call: () => {
            Assert.assert(Workspace.activeWindow !== null, { message: "moveCursorToFocus should never be called if there's no focused window" });
            const frame = (Workspace.activeWindow! as MockKwinClient).getActualFrameGeometry();
            workspaceMock.cursorPos.x = Math.floor(frame.x + frame.width/2);
            workspaceMock.cursorPos.y = Math.floor(frame.y + frame.height/2);
        },
        finished: new MockQSignal<any[]>(),
        failed: new MockQSignal<[]>(),
    };
    notificationInvalidTiledDesktops = createNotificationMock("Invalid tiled desktops");
    notificationInvalidWindowRules = createNotificationMock("Invalid window rules");
    notificationInvalidPresetWidths = createNotificationMock("Invalid preset widths");
    notificationWindowRuleSaved = createNotificationMock("Window rule saved");
    notificationWindowRuleSaveFailed = createNotificationMock("Window rule save failed");
    const saveRulesFinished = new MockQSignal<any[]>();
    saveRules = {
        __brand: "QmlObject",
        arguments: [],
        call: () => {
            savedWindowRules.push(saveRules.arguments[0]);
            // pretend the D-Bus helper succeeded
            saveRulesFinished.fire([]);
        },
        finished: saveRulesFinished,
        failed: new MockQSignal<[]>(),
    };

    const world = new World(config);
    return { qtMock, workspaceMock, world };
}

function createNotificationMock(description: string): Notification {
    return {
        __brand: "QmlObject",
        sendEvent: () => runLog.push("notification: " + description),
    };
}

function getGridBounds(clientLeft: MockKwinClient, clientRight: MockKwinClient) {
    const columnsWidth = rectRight(clientRight.getActualFrameGeometry()) - clientLeft.getActualFrameGeometry().x;
    const left = tilingArea.x + Math.floor((tilingArea.width - columnsWidth) / 2);
    const right = left + columnsWidth;
    return { left, right };
}

function getWindowHeight(windowsInColumn: number) {
    const totalGaps = (windowsInColumn-1) * gapV;
    return Math.round((tilingArea.height - totalGaps) / windowsInColumn);
}

function getClientManager(world: World): ClientManager {
    // don't do this outside of tests
    let clientManager;
    world.do((cm, dm) => clientManager = cm);
    return clientManager!;
}

function activateRandomWindowOnDesktop(desktop: KwinDesktop) {
    const windows = Workspace.windows.filter(w => w.desktops.includes(desktop));
    if (windows.length > 0) {
        Workspace.activeWindow = randomItem(windows);
    }
}
