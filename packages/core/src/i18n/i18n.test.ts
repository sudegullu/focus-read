import { describe, expect, it } from "vitest";
import { detectLocale, translate } from "./index";

describe("detectLocale", () => {
  it("picks the first supported language, ignoring region", () => {
    expect(detectLocale(["de-DE", "tr-TR", "en-US"])).toBe("tr");
  });

  it("falls back to English", () => {
    expect(detectLocale(["de", "fr"])).toBe("en");
    expect(detectLocale([])).toBe("en");
  });
});

describe("translate", () => {
  it("fills placeholders", () => {
    expect(translate("en", "panel.readingTime", { minutes: 4 })).toBe(
      "4 min read",
    );
    expect(translate("tr", "panel.readingTime", { minutes: 4 })).toBe(
      "4 dk okuma",
    );
  });

  it("leaves unknown placeholders visible instead of dropping them", () => {
    expect(translate("en", "key.heading")).toBe("Add your {provider} API key");
  });
});
