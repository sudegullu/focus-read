import {
  focusRect,
  lineHeightPx,
  OVERLAY_DIM_OPACITY,
  type Rect,
  rulerRect,
} from "@focusread/core";
import {
  OVERLAY_CONTROLLER_KEY,
  type OverlayMode,
  type OverlayTool,
} from "./overlayProtocol";

// Runs inside the page (isolated world): the reading ruler and focus mode.

export interface OverlayController {
  readonly mode: OverlayMode;
  /** Turns `tool` on, or off if it is already on. Returns the new mode. */
  toggle(tool: OverlayTool): OverlayMode;
}

type OverlayScope = typeof globalThis & {
  [OVERLAY_CONTROLLER_KEY]?: OverlayController;
};

const BLOCK_SELECTOR =
  "p, li, h1, h2, h3, h4, h5, h6, blockquote, pre, figure, dt, dd, td, th";

/** Above any page content. */
const TOP_LAYER_Z_INDEX = "2147483647";

/** Spread of the dimming shadow: far beyond any viewport. */
const DIM_SPREAD = "200vmax";

const SPOTLIGHT_RADIUS_PX = 4;

/** Installs the controller once per page; later injections reuse it. */
export function installOverlay(): void {
  const scope = globalThis as OverlayScope;
  if (scope[OVERLAY_CONTROLLER_KEY]) return;

  let mode: OverlayMode = "off";
  let host: HTMLElement | undefined;
  let spotlight: HTMLDivElement | undefined;
  let pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  let frame: number | undefined;

  const elementUnderPointer = () =>
    document.elementFromPoint(pointer.x, pointer.y);

  const currentRect = (): Rect | undefined => {
    const target = elementUnderPointer();
    if (mode === "ruler") {
      const style = target ? getComputedStyle(target) : undefined;
      const lineHeight = lineHeightPx(
        style?.lineHeight ?? "normal",
        style?.fontSize ?? "",
      );
      return rulerRect(pointer.y, lineHeight, window.innerWidth);
    }
    const block = target?.closest(BLOCK_SELECTOR);
    return block ? focusRect(block.getBoundingClientRect()) : undefined;
  };

  const render = () => {
    frame = undefined;
    if (!spotlight) return;
    const rect = currentRect();
    // No block under the pointer in focus mode: leave the page undimmed.
    spotlight.style.display = rect ? "block" : "none";
    if (!rect) return;
    Object.assign(spotlight.style, {
      top: `${String(rect.top)}px`,
      left: `${String(rect.left)}px`,
      width: `${String(rect.width)}px`,
      height: `${String(rect.height)}px`,
    });
  };

  const schedule = () => {
    frame ??= requestAnimationFrame(render);
  };

  const onPointerMove = (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY };
    schedule();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") setMode("off");
  };

  const mount = () => {
    host = document.createElement("focusread-overlay");
    // Clicks and scrolling pass straight through to the page.
    host.style.cssText = `all: initial; position: fixed; inset: 0; pointer-events: none; z-index: ${TOP_LAYER_Z_INDEX};`;
    const shadow = host.attachShadow({ mode: "closed" });
    spotlight = document.createElement("div");
    // No transitions: the spotlight jumps, it never animates.
    spotlight.style.cssText = `position: fixed; pointer-events: none; border-radius: ${String(SPOTLIGHT_RADIUS_PX)}px; box-shadow: 0 0 0 ${DIM_SPREAD} rgba(0, 0, 0, ${String(OVERLAY_DIM_OPACITY)});`;
    shadow.append(spotlight);
    document.documentElement.append(host);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", schedule, {
      passive: true,
      capture: true,
    });
    window.addEventListener("resize", schedule);
    window.addEventListener("keydown", onKeyDown);
  };

  const unmount = () => {
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("scroll", schedule, { capture: true });
    window.removeEventListener("resize", schedule);
    window.removeEventListener("keydown", onKeyDown);
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    host?.remove();
    host = undefined;
    spotlight = undefined;
  };

  function setMode(next: OverlayMode) {
    if (next === mode) return;
    if (mode === "off") mount();
    mode = next;
    if (mode === "off") unmount();
    else schedule();
  }

  scope[OVERLAY_CONTROLLER_KEY] = {
    get mode() {
      return mode;
    },
    toggle(tool) {
      setMode(mode === tool ? "off" : tool);
      return mode;
    },
  };
}
