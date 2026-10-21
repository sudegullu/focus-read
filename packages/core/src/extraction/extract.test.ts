// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { MIN_ARTICLE_CHARS } from "../constants";
import { extractArticle } from "./extract";

const paragraph = (n: number) =>
  `<p>Paragraph ${n} explains one idea in plain words, with enough detail to count as real article text for the extractor.</p>`;

function loadPage(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html");
}

const articlePage = `<!doctype html>
<html lang="en">
  <head><title>Site | Focus tips</title></head>
  <body>
    <nav><a href="/">Home</a><a href="/about">About</a></nav>
    <article>
      <h1>Focus tips</h1>
      ${paragraph(1)}
      ${paragraph(2)}
      <h2>Make a list</h2>
      <ul>
        <li>Write tasks <strong>down</strong></li>
        <li>Pick   one</li>
      </ul>
      ${paragraph(3)}
      ${paragraph(4)}
      ${paragraph(5)}
    </article>
    <footer>Copyright footer text</footer>
  </body>
</html>`;

describe("extractArticle", () => {
  it("extracts article text with headings, list items and paragraph breaks", () => {
    const result = extractArticle(loadPage(articlePage));

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    const { article } = result;
    expect(article.lang).toBe("en");
    expect(article.text).toContain("## Make a list");
    expect(article.text).toContain("- Write tasks down\n\n- Pick one");
    expect(article.text).toContain("Paragraph 1 explains");
    expect(article.text).not.toContain("Copyright footer");
    expect(article.text).not.toContain("About");
    expect(article.wordCount).toBeGreaterThan(80);
  });

  it("does not modify the original document", () => {
    const doc = loadPage(articlePage);
    const before = doc.documentElement.outerHTML;

    extractArticle(doc);

    expect(doc.documentElement.outerHTML).toBe(before);
  });

  it("reports no_content for pages without enough article text", () => {
    const doc = loadPage(
      `<html><body><nav><a href="/">Home</a></nav><p>Short note.</p></body></html>`,
    );

    expect(extractArticle(doc)).toEqual({ status: "no_content" });
    expect("Short note.".length).toBeLessThan(MIN_ARTICLE_CHARS);
  });

  it("leaves lang undefined when the page does not declare one", () => {
    const result = extractArticle(
      loadPage(articlePage.replace(' lang="en"', "")),
    );

    expect(result.status === "ok" && result.article.lang).toBeUndefined();
  });
});
