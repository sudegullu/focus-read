export interface SSEEvent {
  event: string;
  data: string;
}

const LINE_BREAK = /\r\n|\r|\n/;

/** Parses a Server-Sent Events text stream into events. Tolerates chunks split anywhere. */
export async function* parseSSE(
  chunks: AsyncIterable<string>,
): AsyncGenerator<SSEEvent> {
  let buffer = "";
  let dataLines: string[] = [];
  let eventType = "";

  const processLine = (line: string): SSEEvent | undefined => {
    if (line === "") {
      if (dataLines.length === 0) {
        eventType = "";
        return undefined;
      }
      const event = {
        event: eventType || "message",
        data: dataLines.join("\n"),
      };
      dataLines = [];
      eventType = "";
      return event;
    }
    if (line.startsWith(":")) return undefined;

    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);

    if (field === "data") dataLines.push(value);
    else if (field === "event") eventType = value;
    return undefined;
  };

  for await (const chunk of chunks) {
    buffer += chunk;
    for (;;) {
      const match = LINE_BREAK.exec(buffer);
      if (!match) break;
      // A trailing "\r" may be the first half of a "\r\n" split across chunks.
      if (match[0] === "\r" && match.index === buffer.length - 1) break;
      const line = buffer.slice(0, match.index);
      buffer = buffer.slice(match.index + match[0].length);
      const event = processLine(line);
      if (event) yield event;
    }
  }

  // Be lenient with servers that omit the final blank line.
  for (const line of [buffer.replace(/\r$/, ""), ""]) {
    const event = processLine(line);
    if (event) yield event;
  }
}
