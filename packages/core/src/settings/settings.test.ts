import { describe, expect, it } from "vitest";
import { NVIDIA_DEFAULT_MODEL } from "../ai/providers/catalog";
import {
  DEFAULT_SETTINGS,
  modelFor,
  parseSettings,
  resolveLocale,
  withSiteAllowed,
} from "./settings";

describe("parseSettings", () => {
  it("returns defaults for missing or non-object input", () => {
    expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("garbage")).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toEqual({
      version: 1,
      providerId: "nvidia",
      models: {},
      locale: "auto",
      allowedSites: [],
    });
  });

  it("keeps valid fields and resets only the corrupt ones", () => {
    expect(
      parseSettings({ locale: "tr", providerId: "nope", models: 42 }),
    ).toEqual({ ...DEFAULT_SETTINGS, locale: "tr" });
  });

  it("trims model ids", () => {
    expect(
      parseSettings({ models: { nvidia: "  some/model " } }).models,
    ).toEqual({ nvidia: "some/model" });
  });
});

describe("allowedSites", () => {
  it("keeps only unique, valid site origins", () => {
    expect(
      parseSettings({
        allowedSites: [
          "https://a.com",
          "https://a.com",
          "https://b.com/path",
          "chrome://settings",
          42,
        ],
      }).allowedSites,
    ).toEqual([]);
    expect(
      parseSettings({
        allowedSites: ["https://a.com", "https://a.com", "http://b.com"],
      }).allowedSites,
    ).toEqual(["https://a.com", "http://b.com"]);
  });

  it("adds and removes a site", () => {
    const added = withSiteAllowed(DEFAULT_SETTINGS, "https://a.com", true);
    expect(added.allowedSites).toEqual(["https://a.com"]);
    expect(withSiteAllowed(added, "https://a.com", true).allowedSites).toEqual([
      "https://a.com",
    ]);
    expect(withSiteAllowed(added, "https://a.com", false).allowedSites).toEqual(
      [],
    );
  });
});

describe("resolveLocale", () => {
  it("follows the browser when set to auto", () => {
    expect(resolveLocale("auto", ["tr-TR"])).toBe("tr");
  });

  it("uses an explicit choice over the browser language", () => {
    expect(resolveLocale("en", ["tr-TR"])).toBe("en");
  });
});

describe("modelFor", () => {
  it("falls back to the provider default", () => {
    expect(modelFor(DEFAULT_SETTINGS, "nvidia")).toBe(NVIDIA_DEFAULT_MODEL);
    expect(
      modelFor({ ...DEFAULT_SETTINGS, models: { nvidia: "x/y" } }, "nvidia"),
    ).toBe("x/y");
  });
});
