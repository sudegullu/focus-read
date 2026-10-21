import { extractArticle } from "@focusread/core/extraction";

// Unlisted script injected on demand by the background (activeTab + scripting).
// Unlike a WXT content script it sends no "started" message to the page, so pages
// cannot detect it. Its return value is the executeScript result.
export default defineUnlistedScript(() => extractArticle(document));
