import {
  extractArticle,
  type ExtractionResult,
} from "@focusread/core/extraction";

/** Extension pages (FocusRead's own reader page, other extensions) are never summarized. */
const EXTENSION_PROTOCOLS: ReadonlySet<string> = new Set([
  "chrome-extension:",
  "moz-extension:",
  "extension:",
]);

// Unlisted script injected on demand by the background (activeTab + scripting).
// Unlike a WXT content script it sends no "started" message to the page, so pages
// cannot detect it. Its return value is the executeScript result.
export default defineUnlistedScript((): ExtractionResult =>
  EXTENSION_PROTOCOLS.has(location.protocol)
    ? { status: "extension_page" }
    : extractArticle(document),
);
