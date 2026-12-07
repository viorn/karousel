function applyMacro(base: string, value: string) {
    return base.replace("{}", String(value));
}

function normalizeResourceClass(resourceClass: string) {
    return resourceClass.trim().toLowerCase();
}
