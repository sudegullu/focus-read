import { installOverlay } from "@/lib/pageOverlay";

// Unlisted script injected on demand (activeTab or a site permission); it only
// installs the reading ruler / focus mode controller. Nothing is sent to the page.
export default defineUnlistedScript(() => {
  installOverlay();
});
