namespace WindowRules {
    // Treats undefined, "" and ".*" as "match anything", same as WindowRuleEnforcer.
    export function parseRegex(rawRule: string | undefined) {
        if (rawRule === undefined || rawRule === "" || rawRule === ".*") {
            return ".*";
        } else {
            return rawRule;
        }
    }

    // A rule without a caption scope covers the whole window class.
    export function hasCaptionScope(windowRule: WindowRule) {
        return parseRegex(windowRule.caption) !== ".*";
    }

    // Does this rule's class regex fully match the given window class?
    // Rules without a class (match anything) are never considered a class rule.
    export function matchesClass(ruleClass: string | undefined, resourceClass: string) {
        if (parseRegex(ruleClass) === ".*") {
            return false;
        }
        try {
            return new RegExp("^(" + ruleClass + ")$").test(resourceClass);
        } catch (error: any) {
            return false;
        }
    }

    export function matches(windowRule: WindowRule, kwinClient: KwinClient) {
        try {
            const classRegex = new RegExp("^(" + parseRegex(windowRule.class) + ")$");
            const captionRegex = new RegExp("^(" + parseRegex(windowRule.caption) + ")$");
            return classRegex.test(kwinClient.resourceClass) && captionRegex.test(kwinClient.caption);
        } catch (error: any) {
            return false;
        }
    }

    // Turns a literal window class into a regex matching exactly that class.
    export function escapeClass(resourceClass: string) {
        return resourceClass.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }

    // Updates the rule for this window class in place. Never appends a duplicate:
    // - if a rule without caption scope already covers this class, only its tile/width are updated,
    //   keeping the original (possibly broad) pattern, its position and all other rules
    // - exact duplicates of that rule are removed
    // - rules with a caption scope and rules matching everything are left untouched
    // - otherwise a new rule with an escaped literal class is appended
    export function update(windowRules: WindowRule[], resourceClass: string, tile: boolean, width: number | undefined) {
        let updatedRuleIndex = -1;
        for (let i = 0; i < windowRules.length; i++) {
            const windowRule = windowRules[i];
            if (hasCaptionScope(windowRule)) {
                continue;
            }
            if (matchesClass(windowRule.class, resourceClass)) {
                updatedRuleIndex = i;
                break;
            }
        }

        const updatedRuleClass = updatedRuleIndex === -1 ? undefined : windowRules[updatedRuleIndex].class;
        const result: WindowRule[] = [];
        for (let i = 0; i < windowRules.length; i++) {
            const windowRule = windowRules[i];
            if (i === updatedRuleIndex) {
                result.push(withState(windowRule, tile, width));
            } else if (
                updatedRuleClass !== undefined &&
                !hasCaptionScope(windowRule) &&
                windowRule.class === updatedRuleClass
            ) {
                // exact duplicate of the rule we just updated
            } else {
                result.push(windowRule);
            }
        }

        if (updatedRuleIndex === -1) {
            result.push(withState({
                class: escapeClass(resourceClass),
                caption: undefined,
                tile: tile,
            }, tile, width));
        }

        return result;
    }

    export function serialize(windowRules: WindowRule[]) {
        return JSON.stringify(windowRules, null, 4);
    }

    function withState(windowRule: WindowRule, tile: boolean, width: number | undefined) {
        const result: WindowRule = { ...windowRule, tile: tile };
        if (width !== undefined) {
            result.width = width;
        } else {
            delete result.width;
        }
        return result;
    }
}
