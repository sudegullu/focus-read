import {
  chunkParagraph,
  focusEmphasis,
  type ReadingBlock,
  type ReadingFont,
  type ReadingPreferences,
  textToBlocks,
} from "@focusread/core";
import { type CSSProperties, memo, type ReactNode, useMemo } from "react";

/** System font stacks only: no web fonts are downloaded. */
const FONT_STACKS: Record<ReadingFont, string> = {
  sans: 'system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  serif:
    'Charter, "Iowan Old Style", Georgia, Cambria, "Times New Roman", serif',
  mono: 'ui-monospace, "Cascadia Mono", "SF Mono", Consolas, monospace',
};

/** Article headings sit below the panel's own h1/h2. */
const HEADING_LEVEL_OFFSET = 2;
const MAX_HEADING_LEVEL = 6;

function Emphasized({ text, enabled }: { text: string; enabled: boolean }) {
  if (!enabled) return text;
  return focusEmphasis(text).map((segment, index) =>
    segment.emphasis ? (
      <b key={index} className="font-bold">
        {segment.text}
      </b>
    ) : (
      segment.text
    ),
  );
}

function Heading({ level, children }: { level: number; children: ReactNode }) {
  const tag = Math.min(level + HEADING_LEVEL_OFFSET, MAX_HEADING_LEVEL);
  const className = "mt-[1.2em] mb-[0.4em] font-semibold leading-snug";
  switch (tag) {
    case 3:
      return <h3 className={className}>{children}</h3>;
    case 4:
      return <h4 className={className}>{children}</h4>;
    case 5:
      return <h5 className={className}>{children}</h5>;
    default:
      return <h6 className={className}>{children}</h6>;
  }
}

/**
 * The extracted article, rendered locally with the user's reading preferences.
 * Memoized: the panel re-renders on every scroll frame for the progress bar.
 */
export const ReaderText = memo(function ReaderText({
  text,
  lang,
  preferences,
}: {
  text: string;
  lang: string | undefined;
  preferences: ReadingPreferences;
}) {
  const blocks = useMemo<ReadingBlock[]>(() => textToBlocks(text), [text]);
  const emphasis = preferences.focusEmphasis;

  const style: CSSProperties = {
    fontFamily: FONT_STACKS[preferences.font],
    fontSize: `${String(preferences.fontSizePx)}px`,
    lineHeight: preferences.lineHeight,
    letterSpacing: `${String(preferences.letterSpacingEm)}em`,
    maxWidth: `${String(preferences.maxLineWidthCh)}ch`,
  };

  return (
    <div style={style} lang={lang} className="flex flex-col">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "heading":
            return (
              <Heading key={index} level={block.level}>
                <Emphasized text={block.text} enabled={emphasis} />
              </Heading>
            );
          case "listItem":
            return (
              <p key={index} className="mb-[0.4em] pl-[1.2em] -indent-[1.2em]">
                {"• "}
                <Emphasized text={block.text} enabled={emphasis} />
              </p>
            );
          case "paragraph": {
            const chunks = preferences.chunking
              ? chunkParagraph(block.text, lang)
              : [block.text];
            return (
              <div key={index} className="mb-[1em] flex flex-col gap-[0.5em]">
                {chunks.map((chunk, chunkIndex) => (
                  <p key={chunkIndex}>
                    <Emphasized text={chunk} enabled={emphasis} />
                  </p>
                ))}
              </div>
            );
          }
        }
      })}
    </div>
  );
});
