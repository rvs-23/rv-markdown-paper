import { describe, expect, it } from "vitest";
import type { Root } from "mdast";
import { parseMarkdown, preprocess } from "../src/parse/markdown.js";
import { splitFrontMatter } from "../src/parse/frontmatter.js";
import { fenceInfo } from "../src/parse/fence.js";
import { wrapCode } from "../src/generate/code-wrap.js";
import { formatDate } from "../src/convert.js";

const types = (t: Root) => t.children.map((n) => n.type);

describe("front matter", () => {
  it("splits YAML from the body", () => {
    const fm = splitFrontMatter("---\ntype: lesson\nauthor: Rv\n---\n# Title\n");
    expect(fm.data).toEqual({ type: "lesson", author: "Rv" });
    expect(fm.body).toBe("# Title\n");
  });
  it("treats a file without front matter as all body", () => {
    expect(splitFrontMatter("# Title").data).toEqual({});
  });
  it("formats dates", () => {
    expect(formatDate("2026-11-02")).toBe("2 November 2026");
    expect(formatDate(new Date(Date.UTC(2026, 10, 2)))).toBe("2 November 2026");
    expect(formatDate("Spring 2026")).toBe("Spring 2026");
  });
});

describe("Obsidian preprocessing", () => {
  it("drops comments and block ids but not code", () => {
    expect(preprocess("a %%gone%% b ^id-1")).toBe("a  b");
    expect(preprocess("`%%kept%%`")).toBe("`%%kept%%`");
    expect(preprocess("```\n%%kept%%\n```")).toBe("```\n%%kept%%\n```");
    expect(preprocess("a %%start\nstill hidden\nend%% b")).toBe("a \n b");
  });
});

describe("parseMarkdown", () => {
  it("turns callouts into callout nodes", () => {
    const t = parseMarkdown("> [!faq]- Why?\n> Because.");
    const c = t.children[0] as { type: string; kind: string; fold: string; title: unknown[]; children: unknown[] };
    expect(c.type).toBe("callout");
    expect(c.kind).toBe("faq");
    expect(c.fold).toBe("-");
    expect(c.title).toHaveLength(1);
    expect(c.children).toHaveLength(1);
  });
  it("keeps a plain blockquote", () => {
    expect(types(parseMarkdown("> just a quote"))).toEqual(["blockquote"]);
  });
  it("rewrites wikilinks, highlights, tags and embeds", () => {
    const p = parseMarkdown("See [[Note|alias]] and ==this== #tag ![[img.png|300]]").children[0] as { children: Array<{ type: string; value?: string; size?: number }> };
    const kinds = p.children.map((c) => c.type);
    expect(kinds).toContain("highlight");
    expect(kinds).toContain("tag");
    expect(p.children.find((c) => c.type === "embed")?.size).toBe(300);
    expect(p.children.map((c) => c.value ?? "").join("")).toContain("alias");
  });
  it("does not read #1 or code as tags", () => {
    const p = parseMarkdown("issue #12 and `#x`").children[0] as { children: Array<{ type: string }> };
    expect(p.children.map((c) => c.type)).not.toContain("tag");
  });
  it("reads one-line $$ as display maths", () => {
    expect(types(parseMarkdown("$$x^2$$"))).toEqual(["math"]);
    expect(types(parseMarkdown("text $$x$$ inline"))).toEqual(["paragraph"]);
  });
  it("keeps image alt Markdown and |width", () => {
    const img = (parseMarkdown("![Rows after `groupBy`|360](x.png)").children[0] as unknown as { children: Array<{ alt: string; data: { width: number } }> }).children[0]!;
    expect(img.alt).toBe("Rows after `groupBy`");
    expect(img.data.width).toBe(360);
  });
  it("does not eat text that looks like a text directive", () => {
    const p = parseMarkdown("Meet at 5:45 today").children[0] as { children: Array<{ value: string }> };
    expect(p.children.map((c) => c.value).join("")).toBe("Meet at 5:45 today");
  });
  it("reads :::margin blocks", () => {
    expect(types(parseMarkdown(":::margin\nA cue\n:::"))).toEqual(["containerDirective"]);
  });
});

describe("fence info", () => {
  it("reads both syntaxes", () => {
    expect(fenceInfo("python", 'title="a.py"')).toEqual({ lang: "python", title: "a.py", label: null });
    expect(fenceInfo('{.py', 'filename="b.py" lang-label="Py"}')).toEqual({ lang: "py", title: "b.py", label: "Py" });
  });
});

describe("wrapCode", () => {
  it("hangs continuations past the indent", () => {
    const w = wrapCode("    alpha beta gamma delta epsilon", 20);
    expect(w.lines[0]).toBe("    alpha beta gamma");
    expect(w.lines[1]!.startsWith("      ")).toBe(true);
    expect(w.cont).toEqual([[2, 4]]);
  });
  it("leaves short lines alone", () => {
    expect(wrapCode("a\n\nb", 20)).toEqual({ lines: ["a", "", "b"], cont: [] });
  });
});
