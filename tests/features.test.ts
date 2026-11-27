// Features from the 2026-11-09 review: landscape, symbols, contents, page breaks,
// cross-references, watermark, cover, inline tags and the header logo.
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { prepare } from "../src/convert.js";
import { compile } from "../src/render.js";
import { SAMPLES } from "./samples.js";

const PNG = fileURLToPath(new URL("fixtures/vault/attachments/spark-ui.png", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "mdpdf-feat-"));
let n = 0;

const hasPoppler = (() => {
  try {
    execFileSync("pdftotext", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

interface Page { w: number; h: number; text: string; words: Array<{ x0: number; y: number; x1: number; w: string }> }

/** Pages of a PDF: size in pt, plain text and word boxes. */
function pages(pdf: string): Page[] {
  const html = execFileSync("pdftotext", ["-bbox", pdf, "-"], { encoding: "utf8" });
  return [...html.matchAll(/<page width="([\d.]+)" height="([\d.]+)">([\s\S]*?)<\/page>/g)].map((m) => {
    const words = [...m[3]!.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="[\d.]+">([^<]*)<\/word>/g)]
      .map((w) => ({ x0: +w[1]!, y: +w[2]!, x1: +w[3]!, w: w[4]!.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">") }));
    return { w: +m[1]!, h: +m[2]!, words, text: words.map((w) => w.w).join(" ") };
  });
}

/** Writes `md` (and any extra files) to a fresh folder and returns the generated Typst, warnings and PDF path. */
async function build(md: string, flags: Record<string, string | boolean> = {}, files: Record<string, string> = {}, compileIt = true) {
  const sub = join(dir, String(++n));
  mkdirSync(sub);
  for (const [name, from] of Object.entries(files)) copyFileSync(from, join(sub, name));
  writeFileSync(join(sub, "note.md"), md);
  const p = await prepare(join(sub, "note.md"), flags, null);
  const pdf = join(sub, "out.pdf");
  const warnings = [...p.warnings];
  if (compileIt) warnings.push(...(await compile(p.typst, p.root, pdf)).warnings);
  return { typst: p.typst, warnings, pdf, dir: sub };
}

const overlapping = (p: Page) =>
  p.words.flatMap((a) => p.words.filter((b) => b !== a && Math.abs(a.y - b.y) <= 1 && b.x0 > a.x0 && b.x0 < a.x1 - 0.5).map((b) => `${a.w}/${b.w}`));

describe("page breaks", () => {
  it("\\newpage, {.pagebreak} and a page-break div start new pages", async () => {
    const r = await build("# T\n\nOne.\n\n\\newpage\n\nTwo.\n\n## Three {.pagebreak}\n\nText.\n\n<div style=\"page-break-after: always\"></div>\n\nFour.\n");
    expect(r.typst.match(/#pagebreak\(weak: true\)/g)).toHaveLength(3);
    if (hasPoppler) expect(pages(r.pdf).map((p) => p.text.includes("Four"))).toEqual([false, false, false, true]);
  });

  it("works between lesson rows", async () => {
    const r = await build("---\ntype: lesson\n---\n## A\n\nOne.\n\n\\newpage\n\n## B\n\nTwo.\n");
    expect(r.typst).toContain("#pagebreak(weak: true)");
  });
});

describe.skipIf(!hasPoppler)("cross-references", () => {
  it("resolve to the figure and equation numbers, forward or back; a missing id prints as written", async () => {
    const r = await build("# T\n\nSee [@fig:a] and [@eq:b], not [@fig:none].\n\n$$x^2$$ {#eq:b}\n\n![Cap](c.png){#fig:a}\n\nAgain [@eq:b].\n", {}, { "c.png": PNG });
    const text = pages(r.pdf).map((p) => p.text).join(" ");
    expect(text).toMatch(/See Fig\. 1 and \(1\), not \[@fig:none\]/);
    expect(text).toContain("Again (1)");
  });

  it("warn about a repeated id", async () => {
    const r = await build("$$a$$ {#eq:x}\n\n$$b$$ {#eq:x}\n", {}, {}, false);
    expect(r.warnings.some((w) => w.includes("eq:x is used twice"))).toBe(true);
  });
});

describe("inline tags", () => {
  it("<sup>, <sub>, <u> and <kbd> print; other tags warn", async () => {
    const r = await build("H<sub>2</sub>O, r<sup>2</sup>, <u>under</u>, <kbd>Ctrl</kbd>, <span>x</span>\n", {}, {}, false);
    for (const f of ["#sub[2]", "#super[2]", "#uline[under]", "#kbd[Ctrl]"]) expect(r.typst).toContain(f);
    expect(r.warnings.filter((w) => w.startsWith("HTML dropped"))).toEqual(["HTML dropped: <span>"]);
  });
});

describe.skipIf(!hasPoppler)("contents, cover and watermark", () => {
  const doc = "---\ntoc: true\ncover: true\nwatermark: Draft\nauthor: Rv\n---\n# Title\n\n## First\n\nText.\n\n### Sub\n\nMore.\n\n## Second {.pagebreak}\n\nEnd.\n";

  it("lists the ## and ### headings with the pages they print on, numbered after the cover", async () => {
    const r = await build(doc);
    const ps = pages(r.pdf);
    expect(ps).toHaveLength(3);
    expect(ps[0]!.text).toContain("Title");
    expect(ps[0]!.text).not.toContain("001");
    // Each entry's page number sits on its line.
    const folioOn = (word: string) => {
      const w = ps[1]!.words.find((x) => x.w === word)!;
      return ps[1]!.words.find((x) => /^\d{3}$/.test(x.w) && Math.abs(x.y - w.y) < 2 && x.x0 > w.x1)?.w;
    };
    expect(ps[1]!.text).toContain("CONTENTS");
    expect([folioOn("First"), folioOn("Sub"), folioOn("Second")]).toEqual(["001", "001", "002"]);
    expect(ps[2]!.text).toContain("002");
  });

  it("draws the watermark on every page, the cover included", async () => {
    const r = await build(doc);
    expect(r.typst).toContain('watermark: "Draft"');
    expect(r.typst).toMatch(/#cover-page\([^\n]*watermark: "Draft"/);
  });
});

describe("logo", () => {
  it("--logo embeds the image; a missing logo warns", async () => {
    const ok = await build("# T\n", { logo: PNG }, {}, false);
    expect(ok.typst).toMatch(/logo: "iVBOR[A-Za-z0-9+/=]+", logo-format: "png"/);
    const missing = await build("---\nlogo: nope.png\n---\n# T\n", {}, {}, false);
    expect(missing.warnings.some((w) => w.startsWith("logo not found"))).toBe(true);
  });

  it("a front matter logo resolves next to the note", async () => {
    const r = await build("---\nlogo: brand.png\n---\n# T\n", {}, { "brand.png": PNG });
    expect(r.typst).toContain('logo-format: "png"');
  });
});

describe("symbols", () => {
  it("❗ ✓ ✗ ⚠ ★ have a font", async () => {
    const r = await build("Alert ❗ ✓ ✗ ⚠ ★\n", {}, {}, false);
    expect(r.warnings.filter((w) => /no bundled font|box/.test(w))).toEqual([]);
  });
});

describe.skipIf(!hasPoppler)("landscape", () => {
  const wide = `| ${Array.from({ length: 15 }, (_, i) => `Column ${i}`).join(" | ")} |\n|${"---|".repeat(15)}\n` +
    Array.from({ length: 3 }, () => `| ${Array.from({ length: 15 }, (_, i) => ["Godrej Florenne Premia", "₹13,543", "1.05", "Villa G+3"][i % 4]).join(" | ")} |`).join("\n");

  it("a :::landscape block gets its own landscape page; the pages around it stay portrait", async () => {
    const r = await build(`# T\n\nBefore.\n\n:::landscape\n${wide}\n:::\n\nAfter.\n`);
    const ps = pages(r.pdf);
    expect(ps.map((p) => (p.w > p.h ? "L" : "P"))).toEqual(["P", "L", "P"]);
    expect(overlapping(ps[1]!)).toEqual([]);
    expect(ps[1]!.text).toContain("002");
  });

  it("two {.landscape} sections in a row both turn", async () => {
    const r = await build(`# T\n\nIntro.\n\n## A {.landscape}\n\n${wide}\n\n## B {.landscape}\n\n${wide}\n\n## C\n\nEnd.\n`);
    expect(pages(r.pdf).map((p) => (p.w > p.h ? "L" : "P"))).toEqual(["P", "L", "L", "P"]);
  });

  it("{.landscape} on a heading turns its section", async () => {
    const r = await build(`# T\n\nIntro.\n\n## Board {.landscape}\n\n${wide}\n\n## Next\n\nText.\n`);
    expect(pages(r.pdf).map((p) => (p.w > p.h ? "L" : "P"))).toEqual(["P", "L", "P"]);
  });

  for (const [name, path] of Object.entries(SAMPLES)) {
    if (name.startsWith("mermaid")) continue;
    it(`--orientation landscape sets every page landscape with no overlapping text: ${name}`, async () => {
      const p = await prepare(path, { orientation: "landscape" }, null);
      const pdf = join(mkdtempSync(join(dir, "land-")), "out.pdf");
      await compile(p.typst, p.root, pdf);
      const ps = pages(pdf);
      expect(ps.every((pg) => pg.w > pg.h)).toBe(true);
      expect(ps.flatMap(overlapping)).toEqual([]);
    });
  }
});

describe.skipIf(!hasPoppler)("tables", () => {
  it("keep smart quotes in cells", async () => {
    const r = await build('| A | B |\n|---|---|\n| Hard "no" list | x |\n');
    expect(pages(r.pdf)[0]!.text).toContain("“no”");
  });
});

describe("review fixes (Sonnet review)", () => {
  const SVG_TALL = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="1100"><rect width="400" height="1100" fill="#888"/></svg>`;
  const text = (pdf: string) => pages(pdf).map((p) => p.text).join(" ");

  it("a page break or landscape section after a numbered step builds", async () => {
    for (const tail of ["## Next {.pagebreak}\n\nX.\n", "## Wide {.landscape}\n\nX.\n", "\\newpage\n\nX.\n"]) {
      const r = await build(`# T\n\n## Steps\n\n### 1. First\n\ntext\n\n${tail}`);
      expect(r.warnings.filter((w) => /error/i.test(w))).toEqual([]);
    }
  });

  it("a page break inside a quote, margin note, summary band or list item is ignored", async () => {
    const r = await build("---\ntype: lesson\n---\n## A\n\n> quoted\n>\n> \\newpage\n\n:::margin\nterm\n\n\\newpage\n:::\n\nBody.\n\n- item\n\n  \\newpage\n\n:::summary\nsum\n\n\\newpage\n:::\n");
    if (hasPoppler) expect(text(r.pdf)).not.toContain("newpage");
  });

  it("\\newpage straight before a table builds and breaks", async () => {
    const r = await build("# T\n\nIntro.\n\n\\newpage\n\n| a | b |\n|---|---|\n| 1 | 2 |\n");
    if (hasPoppler) expect(pages(r.pdf)).toHaveLength(2);
  });

  it.skipIf(!hasPoppler)("an embed before a table prints all of the embedded note", async () => {
    const sub = join(dir, String(++n));
    mkdirSync(sub);
    writeFileSync(join(sub, "Long.md"), Array.from({ length: 70 }, (_, i) => `Paragraph number ${i} of the embedded note.`).join("\n\n"));
    writeFileSync(join(sub, "note.md"), "# T\n\n![[Long]]\n\n| a | b |\n|---|---|\n| 1 | 2 |\n");
    const p = await prepare(join(sub, "note.md"), {}, null);
    await compile(p.typst, p.root, join(sub, "out.pdf"));
    // Every paragraph prints inside a page's text area, none clipped past its foot.
    const last = pages(join(sub, "out.pdf")).flatMap((pg) => pg.words.filter((w) => w.w === "69").map((w) => ({ y: w.y, h: pg.h })));
    expect(last).toHaveLength(1);
    expect(last[0]!.y).toBeLessThan(last[0]!.h - 60);
  });

  it.skipIf(!hasPoppler)("a page-break div directly followed by a heading keeps the heading", async () => {
    const r = await build('# T\n\nOne.\n\n<div style="page-break-after: always"></div>\n## Chapter Two\nText two.\n');
    expect(text(r.pdf)).toContain("Chapter Two");
    expect(text(r.pdf)).toContain("Text two.");
  });

  it("lesson section numbers follow reading order around landscape sections", async () => {
    const r = await build("---\ntype: lesson\nsection-numbers: true\n---\n## Alpha\n\na\n\n## Beta {.landscape}\n\nb\n\n## Gamma\n\nc\n", {}, {}, false);
    expect([...r.typst.matchAll(/num: "(\d)"/g)].map((m) => m[1])).toEqual(["1", "2", "3"]);
  });

  it.skipIf(!hasPoppler)("a tall figure on a landscape page fits that page", async () => {
    const sub = join(dir, String(++n));
    mkdirSync(sub);
    writeFileSync(join(sub, "tall.svg"), SVG_TALL);
    writeFileSync(join(sub, "note.md"), "# T\n\n:::landscape\n![Tall caption here](tall.svg)\n:::\n");
    const p = await prepare(join(sub, "note.md"), {}, null);
    await compile(p.typst, p.root, join(sub, "out.pdf"));
    const land = pages(join(sub, "out.pdf")).find((pg) => pg.w > pg.h)!;
    const cap = land.words.find((w) => w.w === "Tall")!;
    // Inside the text area: the bottom margin is 22 mm (62 pt).
    expect(cap.y).toBeLessThan(land.h - 62);
  });

  it.skipIf(!hasPoppler)("contents entries don't repeat a heading's link note or footnote", async () => {
    const r = await build("---\ntoc: true\n---\n# T\n\n## [Spark](https://spark.apache.org) basics\n\nText.\n");
    expect(text(r.pdf).match(/spark\.apache\.org/g)).toHaveLength(1);
  });

  it("{.pagebreak} right after a paragraph still breaks", async () => {
    const r = await build("# T\n\nPara text.\n## Next {.pagebreak}\n\nX.\n");
    expect(r.typst).toContain("#pagebreak(weak: true)");
    expect(r.typst).not.toContain("newpage");
  });

  it("an id inside a callout keeps the callout whole and resolves", async () => {
    const r = await build("# T\n\nSee [@fig:a].\n\n> [!note]\n> ![Cap](c.png){#fig:a}\n> more text\n", {}, { "c.png": PNG });
    expect(r.typst).toMatch(/#callout\([^\n]*\n[\s\S]*more text[\s\S]*\n\]/);
    if (hasPoppler) expect(text(r.pdf)).toContain("See Fig. 1");
  });

  it("an attribute inside inline code prints as written", async () => {
    const r = await build("Use `![Cap](x.png){#fig:x}` here.\n", {}, {}, false);
    expect(r.typst).toContain("{#fig:x}");
  });

  it("a --- before a landscape section draws no stray rule", async () => {
    const r = await build("# T\n\nA\n\n---\n\n## W {.landscape}\n\nt\n\n---\n\n## N\n\nz\n", {}, {}, false);
    expect(r.typst).not.toContain("#hrule()");
  });

  it("a --- before a numbered step keeps the step's hanging indent", async () => {
    const r = await build("# T\n\n### 1. One\n\na\n\n---\n\n### 2. Two\n\nb\n", {}, {}, false);
    expect(r.typst.match(/#step-body\[/g)).toHaveLength(2);
    expect(r.typst).toContain("rule: true");
  });

  it("page markers on the title are ignored", async () => {
    const r = await build("# Title {.landscape}\n\nIntro.\n", {}, {}, false);
    expect(r.typst).toContain("#title-block([Title]");
    expect(r.typst).not.toContain("#orient(");
  });

  it("an HTML comment block drops quietly", async () => {
    const r = await build("Text.\n\n<!-- a note to self -->\n\nMore.\n", {}, {}, false);
    expect(r.warnings.filter((w) => w.startsWith("HTML"))).toEqual([]);
  });

  it("an Obsidian image embed takes an id", async () => {
    const r = await build("See [@fig:z].\n\n![[c.png]]{#fig:z}\n", {}, { "c.png": PNG });
    expect(r.typst).toContain('#ref-target("fig:z", "fig", 1)');
  });

  it("a reference with no target warns", async () => {
    const r = await build("See [@fig:none].\n", {}, {}, false);
    expect(r.warnings.some((w) => w.includes("[@fig:none] has no target"))).toBe(true);
  });

  it("diagrams in a landscape run are drawn for the landscape column", async () => {
    const { prepareMermaid } = await import("../src/prepare/mermaid.js");
    const { mermaidLook } = await import("../src/convert.js");
    const { parseMarkdown } = await import("../src/parse/markdown.js");
    const { resolveOptions } = await import("../src/options.js");
    const { loadTokens } = await import("../src/theme.js");
    const o = resolveOptions({}, {});
    const widths: number[] = [];
    const fake = async (sources: string[], look: { columnWidth: number }) => (widths.push(look.columnWidth), sources.map(() => null));
    const tree = parseMarkdown("```mermaid\nflowchart LR\n a-->b\n```\n\n:::landscape\n```mermaid\nflowchart LR\n c-->d\n```\n:::\n");
    await prepareMermaid(tree, fake as never, (orient) => mermaidLook(loadTokens(), o, orient ?? o.orientation));
    expect(widths.sort()).toEqual([166, 253]);
  });
});

describe.skipIf(!hasPoppler)("tables that can't be read as tables", () => {
  it("a table too wide even at the floor prints as cards, every cell kept", async () => {
    const cols = 20;
    const r = await build(`# T\n\n| ${Array.from({ length: cols }, (_, i) => `Head${i}`).join(" | ")} |\n|${"---|".repeat(cols)}\n| ${Array.from({ length: cols }, (_, i) => `Valuation${i}`).join(" | ")} |\n`);
    const text = pages(r.pdf).map((p) => p.text).join(" ");
    for (let i = 1; i < cols; i++) expect(text).toContain(`Head${i} Valuation${i}`);
    expect(r.warnings.some((w) => w.includes("one card per row"))).toBe(true);
  });

  it("only a row taller than a page becomes a card; the table resumes after it", async () => {
    const long = Array.from({ length: 1400 }, (_, i) => `word${i}`).join(" ");
    const r = await build(`# T\n\n| Name | Area | Price | Notes |\n|---|---|---|---|\n| A | North | 1 | short |\n| B | South | 2 | ${long} |\n| C | East | 3 | short |\n`, {}, {}, false);
    const pdf = (await build(`# T\n\n| Name | Area | Price | Notes |\n|---|---|---|---|\n| A | North | 1 | short |\n| B | South | 2 | ${long} |\n| C | East | 3 | short |\n`)).pdf;
    const text = pages(pdf).map((p) => p.text).join(" ");
    expect(r.typst).toContain("#md-table(");
    // Row A and C stay in a table (header repeated); row B's fields print as "Name value" pairs.
    expect(text.match(/NAME AREA PRICE NOTES/g)!.length).toBeGreaterThanOrEqual(2);
    expect(text).toContain("South");
  });
});

describe.skipIf(!hasPoppler)("landscape first for wide tables", () => {
  const wideTable = (cols: number, cell: string) =>
    `| ${Array.from({ length: cols }, (_, i) => `Head${i}`).join(" | ")} |\n|${"---|".repeat(cols)}\n` +
    Array.from({ length: 3 }, () => `| ${Array.from({ length: cols }, () => cell).join(" | ")} |`).join("\n");

  it("a table that only fits in landscape moves there, with its heading and intro", async () => {
    const r = await build(`# T\n\nBefore.\n\n## Board\n\nThe scores:\n\n${wideTable(14, "Bengaluru")}\n\n## After\n\nEnd.\n`);
    const ps = pages(r.pdf);
    expect(ps.map((p) => (p.w > p.h ? "L" : "P"))).toEqual(["P", "L", "P"]);
    expect(ps[1]!.text).toContain("Board");
    expect(ps[1]!.text).toContain("The scores:");
    expect(overlapping(ps[1]!)).toEqual([]);
  });

  it("a table that fits in portrait stays portrait", async () => {
    const r = await build(`# T\n\n## Small\n\n${wideTable(4, "word")}\n`);
    expect(pages(r.pdf).every((p) => p.h > p.w)).toBe(true);
  });

  it("a table too wide even for landscape stays portrait, as cards", async () => {
    const r = await build(`# T\n\n${wideTable(24, "Valuationword")}\n`);
    const ps = pages(r.pdf);
    expect(ps.every((p) => p.h > p.w)).toBe(true);
    expect(ps[0]!.text).toMatch(/Head1\s+Valuationword/);
  });
});
