class WindowRuleEnforcer {
    private preferFloating: ClientMatcher;
    private preferTiling: ClientMatcher;
    private followCaption: RegExp;
    private windowRules: WindowRule[];
    private readonly config: WindowRuleEnforcer.Config;

    constructor(windowRules: WindowRule[], config: WindowRuleEnforcer.Config) {
        this.config = config;
        this.preferFloating = new ClientMatcher(WindowRuleEnforcer.emptyRegex());
        this.preferTiling = new ClientMatcher(WindowRuleEnforcer.emptyRegex());
        this.followCaption = WindowRuleEnforcer.emptyRegex();
        this.windowRules = [];
        this.setRules(windowRules);
    }

    // Allows changing the rules at runtime (after "save state to rule")
    public setRules(windowRules: WindowRule[]) {
        this.windowRules = windowRules;
        const [floatRegex, tileRegex, followCaptionRegex] = WindowRuleEnforcer.createWindowRuleRegexes(windowRules);
        this.preferFloating = new ClientMatcher(floatRegex);
        this.preferTiling = new ClientMatcher(tileRegex);
        this.followCaption = followCaptionRegex;
    }

    public getRules() {
        return this.windowRules;
    }

    public shouldTile(kwinClient: KwinClient) {
        return this.preferTiling.matches(kwinClient) || (
            !this.config.floatingByDefault &&
            kwinClient.normalWindow &&
            !kwinClient.transient &&
            !kwinClient.modal &&
            kwinClient.managed &&
            kwinClient.pid > -1 &&
            !kwinClient.fullScreen &&
            !Clients.isFullScreenGeometry(kwinClient) &&
            !this.preferFloating.matches(kwinClient)
        );
    }

    // Width remembered in a matching tiling rule, if any.
    public getPreferredWidth(kwinClient: KwinClient) {
        for (const windowRule of this.windowRules) {
            if (windowRule.width === undefined) {
                continue;
            }
            if (!WindowRules.matches(windowRule, kwinClient)) {
                continue;
            }
            return windowRule.width;
        }
        return undefined;
    }

    public initClientSignalManager(world: World, kwinClient: KwinClient) {
        if (!this.followCaption.test(kwinClient.resourceClass)) {
            return null;
        }

        const enforcer = this;
        const manager = new SignalManager();
        manager.connect(kwinClient.captionChanged, () => {
            const shouldTile = Clients.canTileNow(kwinClient) && enforcer.shouldTile(kwinClient);
            world.do((clientManager, desktopManager) => {
                const desktop = desktopManager.getDesktopForClient(kwinClient);
                if (shouldTile && desktop !== undefined) {
                    clientManager.tileKwinClient(kwinClient, desktop.grid);
                } else {
                    clientManager.floatKwinClient(kwinClient);
                }
            });
        });
        return manager;
    }

    private static createWindowRuleRegexes(windowRules: WindowRule[]) {
        const floatRegexes: string[] = [];
        const tileRegexes: string[] = [];
        const followCaptionRegexes: string[] = [];
        for (const windowRule of windowRules) {
            const ruleClass = WindowRules.parseRegex(windowRule.class);
            const ruleCaption = WindowRules.parseRegex(windowRule.caption);
            const ruleString = ClientMatcher.getRuleString(
                WindowRuleEnforcer.wrapParens(ruleClass),
                WindowRuleEnforcer.wrapParens(ruleCaption),
            );

            (windowRule.tile ? tileRegexes : floatRegexes).push(ruleString);
            if (WindowRules.hasCaptionScope(windowRule)) {
                followCaptionRegexes.push(ruleClass);
            }
        }

        return [
            WindowRuleEnforcer.joinRegexes(floatRegexes),
            WindowRuleEnforcer.joinRegexes(tileRegexes),
            WindowRuleEnforcer.joinRegexes(followCaptionRegexes),
        ];
    }

    private static emptyRegex() {
        return new RegExp("a^"); // match nothing
    }

    private static joinRegexes(regexes: string[]) {
        if (regexes.length === 0) {
            return WindowRuleEnforcer.emptyRegex();
        }

        if (regexes.length === 1) {
            return new RegExp("^(" + regexes[0] + ")$");
        }

        const joinedRegexes = regexes.map(WindowRuleEnforcer.wrapParens).join("|");
        return new RegExp("^(" + joinedRegexes + ")$");
    }

    private static wrapParens(str: string) {
        return "(" + str + ")";
    }
}

namespace WindowRuleEnforcer {
    export interface Config {
        floatingByDefault: boolean;
    }
}
