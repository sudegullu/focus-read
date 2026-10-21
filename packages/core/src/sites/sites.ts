/** The origin ("https://example.com") of a web page URL; undefined for anything else. */
export function siteOrigin(url: string | undefined): string | undefined {
  if (url === undefined) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.origin
      : undefined;
  } catch {
    return undefined;
  }
}

/** Host permission pattern for one site, as requested from Chrome. */
export function sitePermissionPattern(origin: string): string {
  return `${origin}/*`;
}

/** Short, readable site name for the UI ("example.com"). */
export function siteLabel(origin: string): string {
  return new URL(origin).host;
}
