interface WindowRule {
    class: string | undefined;
    caption: string | undefined;
    tile: boolean;
    width?: number; // in pixels, only meaningful together with "tile": true
}
