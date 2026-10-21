import { describe, expect, it } from "vitest";
import { parseRetryAfter } from "./retryAfter";

describe("parseRetryAfter", () => {
  const now = Date.parse("2026-10-21T12:00:00Z");

  it("parses delta-seconds", () => {
    expect(parseRetryAfter("12", now)).toBe(12_000);
  });

  it("parses an HTTP date relative to now", () => {
    expect(parseRetryAfter("Wed, 21 Oct 2026 12:00:30 GMT", now)).toBe(30_000);
  });

  it("never returns a negative delay for past dates", () => {
    expect(parseRetryAfter("Wed, 21 Oct 2026 11:00:00 GMT", now)).toBe(0);
  });

  it("returns undefined when missing or malformed", () => {
    expect(parseRetryAfter(null, now)).toBeUndefined();
    expect(parseRetryAfter("soon", now)).toBeUndefined();
  });
});
