import { describe, expect, it } from "vitest";
import { collect, fromArray } from "../../test/helpers";
import { parseSSE } from "./sse";

const parse = (chunks: string[]) => collect(parseSSE(fromArray(chunks)));

describe("parseSSE", () => {
  it("parses events separated by blank lines", async () => {
    expect(await parse(["data: a\n\ndata: b\n\n"])).toEqual([
      { event: "message", data: "a" },
      { event: "message", data: "b" },
    ]);
  });

  it("handles events split across chunks at any point", async () => {
    const stream = "event: update\ndata: hello\n\ndata: world\n\n";
    const chunks = stream.split("");
    expect(await parse(chunks)).toEqual([
      { event: "update", data: "hello" },
      { event: "message", data: "world" },
    ]);
  });

  it("joins multi-line data with newlines", async () => {
    expect(await parse(["data: one\ndata: two\n\n"])).toEqual([
      { event: "message", data: "one\ntwo" },
    ]);
  });

  it("supports CRLF, including a CRLF split between chunks", async () => {
    expect(await parse(["data: one\r", "\ndata: two\r\n\r\n"])).toEqual([
      { event: "message", data: "one\ntwo" },
    ]);
  });

  it("ignores comments and unknown fields", async () => {
    expect(await parse([": keep-alive\nid: 1\ndata: x\n\n"])).toEqual([
      { event: "message", data: "x" },
    ]);
  });

  it("flushes a final event without a trailing blank line", async () => {
    expect(await parse(["data: last"])).toEqual([
      { event: "message", data: "last" },
    ]);
  });
});
