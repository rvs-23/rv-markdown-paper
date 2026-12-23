// Inputs from the phase 0–4 review; each once broke the build or the output.
import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prepare, formatDate } from "../src/convert.js";
import { compile } from "../src/render.js";
import { splitFrontMatter } from "../src/parse/frontmatter.js";
import { parseMarkdown } from "../src/parse/markdown.js";

const dir = mkdtempSync(join(tmpdir(), "mdpdf-reg-"));
let n = 0;

async function render(md: string, flags: Record<string, string | boolean> = {}): Promise<{ typst: string; warnings: string[]; pages: number }> {
  const sub = join(dir, String(++n));
  mkdirSync(sub);
  const file = join(sub, "note.md");
  writeFileSync(file, md);
  const p = await prepare(file, flags, null);
  const out = join(sub, "out.svg");
  const { warnings } = await compile(p.typst, p.root, out);
  const { readdirSync } = await import("node:fs");
  return { typst: p.typst, warnings: [...p.warnings, ...warnings], pages: readdirSync(sub).filter((f) => f.endsWith(".svg")).length };
}

describe("review regressions", () => {
  it("text after a generated call is not read as arguments", async () => {
    const r = await render("`code`(note) and **bold**(x), $n$(log n); #todo(later)\n");
    expect(r.warnings).toEqual([]);
  });

  it("a long callout splits instead of running off the page", async () => {
    const body = Array.from({ length: 120 }, (_, i) => `> Line ${i} of a very long note that keeps going.\n>`).join("\n");
    const r = await render(`> [!note]\n${body}\n`);
    expect(r.pages).toBeGreaterThan(1);
  });

  it("a % in a path doesn't crash", async () => {
    const r = await render("![](100%.png)\n\n![[50% off.png]]\n");
    expect(r.warnings.some((w) => w.includes("not found"))).toBe(true);
  });

  it("prices are not maths", () => {
    const p = parseMarkdown("costs $5 and $10 today").children[0] as { children: Array<{ type: string }> };
    expect(p.children.map((c) => c.type)).toEqual(["text"]);
    const q = parseMarkdown("area $x^2$ here").children[0] as { children: Array<{ type: string }> };
    expect(q.children.map((c) => c.type)).toContain("inlineMath");
  });

  it("callout titles get the Obsidian rewrite", () => {
    const c = parseMarkdown("> [!note] See [[Other|alias]] ==hot== #tag\n> body").children[0] as unknown as { title: Array<{ type: string }> };
    expect(c.title.map((t) => t.type)).toEqual(expect.arrayContaining(["highlight", "tag"]));
  });

  it("highlights span formatting and need tight markers", () => {
    const p = parseMarkdown("==**bold** mark== and a == b and c == d").children[0] as { children: Array<{ type: string }> };
    expect(p.children.filter((c) => c.type === "highlight")).toHaveLength(1);
  });

  it("comments inside a fenced block in a callout are kept", () => {
    const c = parseMarkdown("> [!example]\n> ```\n> %% kept %%\n> ```").children[0] as unknown as { children: Array<{ type: string; value?: string }> };
    expect(c.children.find((k) => k.type === "code")?.value).toContain("%% kept %%");
  });

  it("directive labels become callout titles", async () => {
    const r = await render(":::tip[Custom title]\nBody\n:::\n");
    expect(r.typst).toContain("title: [Custom title]");
  });

  it("a repeated footnote points back; a looping one doesn't recurse", async () => {
    const r = await render("A[^a] and B[^a] and C[^1].\n\n[^a]: Shared.\n[^1]: loop[^1]\n");
    expect(r.typst).toContain("#note-again(");
    expect(r.warnings).toEqual([]);
  });

  it("mixed task lists keep their checkboxes", async () => {
    const r = await render("- [x] done\n- plain\n- [ ] open\n");
    expect(r.typst).toContain("done: none");
    expect(r.typst).toContain("done: true");
  });

  it("empty front matter is front matter; bad dates print as written", () => {
    expect(splitFrontMatter("---\n---\n# T").body).toBe("# T");
    expect(splitFrontMatter("--- \nauthor: Rv\n---\nx").data).toEqual({ author: "Rv" });
    expect(formatDate("2026-13-45")).toBe("2026-13-45");
  });

  it("a margin before the first section doesn't use a section number", async () => {
    const r = await render("---\ntype: lesson\n---\n:::margin\nEarly cue\n:::\n\nIntro.\n\n## First\n\nText.\n", { "section-numbers": true });
    expect(r.typst).toContain('num: "1"');
    expect(r.typst).not.toContain('num: "2"');
  });

  it("code in a lesson answer wraps to the cue column", async () => {
    const md = "---\ntype: lesson\n---\n## Check\n\n1. Question?\n\n> [!check]- Answer\n> ```python\n> result = some_function_name(argument_one, argument_two, argument_three)\n> ```\n";
    const r = await render(md);
    expect(r.typst).toMatch(/cont: \(\(\d+, \d+\)/);
    expect(r.warnings).toEqual([]);
  });

  it("<br> becomes a line break and dropped HTML warns", async () => {
    const r = await render("Line<br>break\n\n<div>gone</div>\n");
    expect(r.typst).toContain("#linebreak()");
    expect(r.warnings.some((w) => w.includes("HTML block dropped"))).toBe(true);
  });
});

describe("final review regressions", () => {
  it("unsupported LaTeX prints as code instead of failing", async () => {
    const r = await render("$$\\nosuchcommand{L} = 1$$\n\nInline $\\nosuchcommand{K}$ too.\n");
    expect(r.warnings.some((w) => w.includes("unsupported LaTeX"))).toBe(true);
  });

  it("twelve footnotes render, two-digit numbers included", async () => {
    const refs = Array.from({ length: 12 }, (_, i) => `n${i}[^${i}]`).join(" ");
    const defs = Array.from({ length: 12 }, (_, i) => `[^${i}]: Note ${i}.`).join("\n");
    const r = await render(`${refs}\n\n${defs}\n`);
    expect(r.warnings).toEqual([]);
  });

  it("a wide A5 table with long code renders", async () => {
    const md = "| a | b | c | d | e | f | g |\n|---|---|---|---|---|---|---|\n| `spark.sql.shuffle.partitions` | 200 | x | y | z | w | `a/b/c/d/e` |\n";
    const r = await render(md, { "page-size": "A5" });
    expect(r.typst).toContain("​");
    expect(r.warnings).toEqual([]);
  });

  it("extra GFM cells are dropped; ```Mermaid is treated as a diagram", async () => {
    const r = await render("| a | b |\n|---|---|\n| 1 | 2 | 3 |\n\n```Mermaid\nflowchart LR\nA-->B\n```\n");
    expect(r.typst).not.toContain("[3]");
    expect(r.typst).toContain("MERMAID");
  });
});

describe("images", () => {
  it("embed at their own resolution and the asked width", async () => {
    const { readFileSync, copyFileSync, mkdirSync: mk } = await import("node:fs");
    const sub = join(dir, "img");
    mk(sub, { recursive: true });
    const src = join(process.cwd(), "design", "claude-design", "images", "circle-of-fifths.png");
    copyFileSync(src, join(sub, "c.png"));
    writeFileSync(join(sub, "note.md"), "![Circle|300](c.png)\n\n![No width](c.png)\n");
    const p = await prepare(join(sub, "note.md"), {}, null);
    expect(p.typst).toContain("width-px: 300");
    // Without |n the file's own pixel width is used, at the same 96 px per inch.
    expect(p.typst).toContain("width-px: 747");
    const out = join(sub, "out.pdf");
    await compile(p.typst, p.root, out);
    // The PDF carries the original pixels (747 px wide), not a downsampled copy.
    expect(readFileSync(out).toString("latin1")).toMatch(/\/Width 747/);
  });
});

describe("v0.1 review regressions", () => {
  it("a footnote in a ### heading renders once", async () => {
    const r = await render("# T\n\n### Heading with note[^1]\n\nText.\n\n[^1]: The note.\n");
    expect(r.warnings).toEqual([]);
    expect(r.typst).not.toContain("#note-again(");
  });

  it("two embedded notes keep their footnotes apart", async () => {
    const sub = join(dir, "embeds");
    mkdirSync(join(sub, ".obsidian"), { recursive: true });
    writeFileSync(join(sub, "A.md"), "From A[^1] and again[^1].\n\n[^1]: Note in A.\n");
    writeFileSync(join(sub, "B.md"), "From B[^1] and again[^1].\n\n[^1]: Note in B.\n");
    writeFileSync(join(sub, "note.md"), "![[A]]\n\n![[B]]\n");
    const p = await prepare(join(sub, "note.md"), {}, null);
    const { warnings } = await compile(p.typst, p.root, join(sub, "out.pdf"));
    expect(warnings).toEqual([]);
  });

  it("headings inside a lesson callout set as body headings", async () => {
    const r = await render("---\ntype: lesson\n---\n## Section\n\n> [!note]\n> ## Inside\n> Text.\n");
    expect(r.typst).toContain("#sec-heading(4,");
  });

  it("captions read inline Markdown", async () => {
    const sub = join(dir, "cap");
    mkdirSync(sub, { recursive: true });
    const { copyFileSync } = await import("node:fs");
    copyFileSync(join(process.cwd(), "design", "claude-design", "images", "zipf.png"), join(sub, "z.png"));
    writeFileSync(join(sub, "note.md"), "![The *slope* is $-1$, see `fit`.](z.png)\n");
    const p = await prepare(join(sub, "note.md"), {}, null);
    expect(p.typst).toMatch(/caption: \[The #emph\[slope\] is #imath/);
  });

  it("Pandoc attributes from older notes are dropped, except page breaks and cross-reference ids", () => {
    const t = parseMarkdown("## Title {#sec-a .pagebreak}\n\n$$ x $$ {#eq:a}\n\n![c](x.png){#fig:x}\n");
    const kids = t.children as unknown as Array<{ type: string; children?: Array<{ type: string; value?: string; data?: { id?: string } }>; data?: { id?: string } }>;
    expect(kids.map((k) => k.type)).toEqual(["paragraph", "heading", "math", "paragraph"]);
    expect(kids[0]!.children![0]!.value).toBe("\\newpage");
    expect(kids[1]!.children![0]!.value).toBe("Title");
    expect(kids[2]!.data?.id).toBe("eq:a");
    expect(kids[3]!.children!.find((c) => c.type === "image")!.data?.id).toBe("fig:x");
  });

  it("front matter title is used when there is no # heading", async () => {
    const r = await render("---\ntitle: From front matter\n---\nBody.\n");
    expect(r.typst).toContain("#title-block([From front matter]");
  });

  it("type: cornell means lesson", async () => {
    const r = await render("---\ntype: cornell\n---\n## A\n\nText.\n");
    expect(r.typst).toContain("#lesson-row(");
  });
});

describe("signature", () => {
  it("sets the last line as the name and the rest as the closing", async () => {
    const r = await render(":::signature\nWarm regards,\n**Rishav**\n:::\n");
    expect(r.typst).toContain("#signature(([Warm regards,],), [Rishav])");
    expect(r.warnings).toEqual([]);
  });
  it("works with just a name", async () => {
    const r = await render(":::signature\nRishav\n:::\n");
    expect(r.typst).toContain("#signature((), [Rishav])");
  });
});
