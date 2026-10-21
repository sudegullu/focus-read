import { describe, expect, it } from "vitest";
import { NVIDIA_DEFAULT_MODEL } from "../ai/providers/catalog";
import {
  contextTokensFor,
  DEFAULT_SETTINGS,
  modelFor,
  parseSettings,
  resolveLocale,
  withModelContext,
  withSiteAllowed,
} from "./settings";

describe("contextTokensFor", () => {
  it("prefers a context learned from the live list over the curated value", () => {
    expect(
      contextTokensFor(DEFAULT_SETTINGS, "groq", "openai/gpt-oss-20b"),
    ).toBe(131_072);
    const learned = withModelContext(
      DEFAULT_SETTINGS,
      "groq",
      "openai/gpt-oss-20b",
      65_536,
    );
    expect(contextTokensFor(learned, "groq", "openai/gpt-oss-20b")).toBe(
      65_536,
    );
  });

  it("is undefined for unknown models", () => {
    expect(
      contextTokensFor(DEFAULT_SETTINGS, "openai", "some-model"),
    ).toBeUndefined();
  });
});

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
      saveSummaries: true,
      collapseFullText: true,
      inputLength: "medium",
      modelContextTokens: {},
      reading: {
        font: "sans",
        fontSizePx: 18,
        lineHeight: 1.7,
        letterSpacingEm: 0,
        maxLineWidthCh: 65,
        focusEmphasis: false,
        chunking: true,
      },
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

describe("reading preferences", () => {
  it("resets only out-of-range or wrong-type fields", () => {
    const { reading } = parseSettings({
      reading: {
        fontSizePx: 99,
        lineHeight: 2,
        font: "comic",
        focusEmphasis: true,
      },
    });
    expect(reading).toMatchObject({
      fontSizePx: 18,
      lineHeight: 2,
      font: "sans",
      focusEmphasis: true,
    });
  });

  it("falls back to defaults when the whole object is corrupt", () => {
    expect(parseSettings({ reading: "big" }).reading).toEqual(
      DEFAULT_SETTINGS.reading,
    );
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
