function getDefaultConfig(): Config {
    const config: any = {};
    for (const prop of configDef) {
        config[prop.name] = prop.default;
    }
    // The shipped defaults mirror one particular desktop setup. Tests need a
    // baseline where normal windows tile and new windows get their own column.
    config.floatingByDefault = false;
    config.stackColumnsByDefault = false;
    config.groupSameClass = false;
    config.gestureScrollInvert = false;
    config.gapsOuterTop = 16;
    config.gapsOuterBottom = 16;
    config.presetWidths = "50%, 100%";
    return config;
}
