// Shared by the page overlay script and the panel. Kept free of dependencies so the
// page script stays tiny; the panel validates results with Zod in browserApi.

export const OVERLAY_MODES = ["off", "ruler", "focus"] as const;
export type OverlayMode = (typeof OVERLAY_MODES)[number];
export type OverlayTool = Exclude<OverlayMode, "off">;

/** Global name of the controller in the isolated world; page scripts cannot see it. */
export const OVERLAY_CONTROLLER_KEY = "__focusreadOverlay";
