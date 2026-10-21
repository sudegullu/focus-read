import { describe, expect, it } from "vitest";
import { siteLabel, siteOrigin, sitePermissionPattern } from "./sites";

describe("siteOrigin", () => {
  it("returns the origin of http(s) pages", () => {
    expect(siteOrigin("https://example.com/a/b?c=1#d")).toBe(
      "https://example.com",
    );
    expect(siteOrigin("http://localhost:8080/x")).toBe("http://localhost:8080");
  });

  it("rejects browser, file and malformed URLs", () => {
    expect(siteOrigin("chrome://extensions")).toBeUndefined();
    expect(siteOrigin("file:///C:/notes.html")).toBeUndefined();
    expect(siteOrigin("not a url")).toBeUndefined();
    expect(siteOrigin(undefined)).toBeUndefined();
  });
});

describe("site helpers", () => {
  it("builds a per-site permission pattern and label", () => {
    expect(sitePermissionPattern("https://example.com")).toBe(
      "https://example.com/*",
    );
    expect(siteLabel("https://www.example.com")).toBe("www.example.com");
  });
});
