// Features that work alone but used to break in combination: equation references
// with right-hand cues, header-only tables, damaged images, page breaks in lists,
// section embeds of landscape sections and images in titles.
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { prepare } from "../src/convert.js";
import type { CliLayer } from "../src/options.js";
import { compile } from "../src/render.js";
import { isImage, svgIntact } from "../src/prepare/assets.js";
import { latexProblem } from "../src/generate/latex.js";
import { formatDate } from "../src/convert.js";

const dir = mkdtempSync(join(tmpdir(), "mdpdf-combo-"));
let n = 0;

const hasPoppler = (() => {
  try {
    execFileSync("pdftotext", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>';

/** Writes the files to a fresh folder, converts `note.md` and returns Typst, warnings and per-page text. */
async function build(files: Record<string, string | Buffer>, flags: CliLayer = {}) {
  const sub = join(dir, String(++n));
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(dirname(join(sub, name)), { recursive: true });
    writeFileSync(join(sub, name), body);
  }
  const p = await prepare(join(sub, "note.md"), flags, null);
  const pdf = join(sub, "out.pdf");
  const warnings = [...p.warnings, ...(await compile(p.typst, p.root, pdf)).warnings];
  const text = hasPoppler ? execFileSync("pdftotext", ["-layout", pdf, "-"], { encoding: "utf8" }).split("\f") : [];
  return { typst: p.typst, options: p.options, warnings, text };
}

describe.skipIf(!hasPoppler)("equation references", () => {
  for (const side of ["left", "right"]) {
    it(`match the printed numbers with ${side}-hand cues`, async () => {
      const md = "See [@eq:a] and [@eq:b].\n\n## Section\n\n$$a$$ {#eq:a}\n\n:::margin\n$$b$$ {#eq:b}\n:::\n\n## Quiz\n\n1. Why?\n\n> [!answer]-\n> $$\n> c\n> $$ {#eq:c}\n\nAnd [@eq:c].\n";
      const r = await build({ "note.md": md }, { type: "lesson", "cue-side": side });
      expect(r.options.cueSide).toBe(side);
      const all = r.text.join("\n");
      // Each equation's label sits on the line of its body; the references must agree.
      // Maths prints in math italic: 𝑎, 𝑏, 𝑐.
      const label = (body: string) => new RegExp(`${body}\\s+\\((\\d)\\)`, "u").exec(all)?.[1];
      const [a, b, c] = ["𝑎", "𝑏", "𝑐"].map(label);
      expect(new Set([a, b, c]).size).toBe(3);
      expect([a, b, c].every(Boolean)).toBe(true);
      expect(all).toContain(`See (${a}) and (${b}).`);
      expect(all).toContain(`And (${c}).`);
    });
  }
});

describe("header-only tables", () => {
  it("print their header", async () => {
    const r = await build({ "note.md": "| Account | Balance |\n|---|---|\n\nAfter.\n" });
    if (hasPoppler) expect(r.text.join(" ")).toMatch(/ACCOUNT\s+BALANCE/);
  });

  it("keep a footnote in the header, cited again later", async () => {
    const r = await build({ "note.md": "| Account[^a] | Balance |\n|---|---|\n\nLater[^a].\n\n[^a]: Note.\n" });
    if (hasPoppler) expect(r.text.join(" ")).toContain("Note.");
  });
});

describe("footnotes in a table header", () => {
  const later = "\nLater[^a].\n\n[^a]: Header note.\n";
  const long = "This is a long explanation. ".repeat(200);
  const cases: Record<string, string> = {
    // The header repeats on every page.
    "a table over several pages": "| Account[^a] | Balance |\n|---|---|\n" + Array.from({ length: 100 }, (_, i) => `| Account ${i} | ${i} |\n`).join("") + later,
    // The first column becomes the card's title, so its header is left out.
    "a table set as cards": `| Key[^a] | Explanation |\n|---|---|\n| k | ${long} |\n` + later,
    "a table broken by a card": `| Key[^a] | Explanation |\n|---|---|\n| a | short |\n| k | ${long} |\n| b | short |\n` + later,
  };
  for (const [name, md] of Object.entries(cases)) {
    it(`are printed once in ${name}, cited again after it`, async () => {
      const r = await build({ "note.md": md });
      if (hasPoppler) {
        const all = r.text.join("\n");
        expect(all.match(/Header note\./g)).toHaveLength(1);
        expect(all).toContain("Later1.");
      }
    });
  }
});

describe("damaged images", () => {
  const gif = (hex: string) => Buffer.from(hex.replace(/\s/g, ""), "hex");
  // A whole 1×1 GIF, then the same with its image data cut off.
  const GOOD_GIF = "47494638396101000100800000000000ffffff2c00000000010001000002024401003b";
  const bad: Record<string, string | Buffer> = {
    "short.gif": gif("47494638396101000100000000 00"),
    "cut.gif": gif(GOOD_GIF.slice(0, -10)),
    "open.svg": '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><g>',
    "doc.svg": '<?xml version="1.0"?><document>not an image</document>',
    "cut.webp": Buffer.concat([Buffer.from("RIFF"), Buffer.from([100, 0, 0, 0]), Buffer.from("WEBPVP8 ")]),
  };

  it("are caught before Typst sees them", () => {
    const sub = join(dir, String(++n));
    mkdirSync(sub);
    for (const [name, body] of Object.entries(bad)) {
      writeFileSync(join(sub, name), body);
      expect(isImage(join(sub, name)), name).toBe(false);
    }
    writeFileSync(join(sub, "good.gif"), gif(GOOD_GIF));
    expect(isImage(join(sub, "good.gif"))).toBe(true);
  });

  it("warn and print as missing references; the document still builds", async () => {
    const md = Object.keys(bad).map((f) => `![x](${f})`).join("\n\n") + "\n\nEnd.\n";
    const r = await build({ "note.md": md, ...bad });
    expect(r.warnings.filter((w) => w.includes("image not readable"))).toHaveLength(Object.keys(bad).length);
  });

  // Each passes the file checks above but makes Typst's decoder fail.
  const undecodable: Record<string, string | Buffer> = {
    "unquoted.svg": '<svg xmlns="http://www.w3.org/2000/svg" width=10 height="10"><rect width="10" height="10"/></svg>',
    "zero.svg": '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"><rect width="10" height="10"/></svg>',
    "empty.webp": Buffer.concat([Buffer.from("RIFF"), Buffer.from([12, 0, 0, 0]), Buffer.from("WEBPVP8 "), Buffer.alloc(4)]),
    "lzw.gif": gif("4749463839610100010000000 02c00000000010001000 00f024c01003b"),
  };

  it("that Typst can't decode warn and print as missing references; good images stay", async () => {
    const md = [...Object.keys(undecodable), "good.gif"].map((f) => `![x](${f})`).join("\n\n") + "\n\nInline ![[zero.svg]] too.\n";
    const r = await build({ "note.md": md, ...undecodable, "good.gif": gif(GOOD_GIF) });
    expect(r.warnings.filter((w) => w.includes("can't be drawn"))).toHaveLength(Object.keys(undecodable).length);
    expect(r.typst).toContain('read("/');
  });

  it("well-formed SVG passes: prolog, doctype, comments, CDATA, namespaces", () => {
    expect(svgIntact(SVG)).toBe(true);
    expect(svgIntact('﻿<?xml version="1.0"?>\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "x.dtd">\n<!-- c -->\n<svg:svg xmlns:svg="http://www.w3.org/2000/svg"><style><![CDATA[a > b {}]]></style><svg:g a="1>2"/></svg:svg>')).toBe(true);
    expect(svgIntact("<svg><g></svg></g>")).toBe(false);
    expect(svgIntact("<svg></svg><svg></svg>")).toBe(false);
  });
});

describe.skipIf(!hasPoppler)("page breaks in lists", () => {
  for (const [marker, indent] of [["-", "  "], ["1.", "   "]]) {
    it(`stay in the item and are ignored (${marker})`, async () => {
      const r = await build({ "note.md": `# Title\n\n${marker} item\n\n${indent}## Inside {.pagebreak}\n\n${indent}Body.\n` });
      expect(r.typst).not.toContain("#pagebreak");
      expect(r.text.filter((t) => t.trim())).toHaveLength(1);
    });
  }
});

describe("heading page classes", () => {
  it("are ignored in a quote or callout, and the heading keeps its text", async () => {
    const r = await build({ "note.md": "# T\n\n> ## Quoted {.pagebreak}\n\n> [!note]\n> ## Called {.landscape}\n" });
    expect(r.typst).not.toContain("#pagebreak");
    expect(r.typst).not.toContain("#orient(");
    expect(r.typst).not.toContain(".pagebreak");
    expect(r.typst).toContain("Quoted");
  });

  it("work after inline code at the end of the heading", async () => {
    const r = await build({ "note.md": "# T\n\nOne.\n\n## Use `x` {.pagebreak}\n\nTwo.\n" });
    expect(r.typst).toContain("#pagebreak(weak: true)");
    expect(r.typst).not.toContain("{.pagebreak}");
  });
});

describe("section embeds", () => {
  it("find a section whose heading changes orientation", async () => {
    const r = await build({
      "note.md": "![[Other#Part]]\n",
      "Other.md": "## Part {.landscape}\n\nSectionSentinel\n\n## Later\n\nOther content.\n",
    });
    expect(r.warnings.join("\n")).not.toContain("embed not found");
    expect(r.typst).toContain("SectionSentinel");
    expect(r.typst).not.toContain("Other content");
  });
});

describe("images in titles", () => {
  it("are prepared in the document title and a callout title", async () => {
    const r = await build({ "note.md": "# ![Logo](logo.svg) Report\n\n> [!note] ![Icon](logo.svg) Title\n> Body.\n", "logo.svg": SVG });
    expect(r.warnings.join("\n")).not.toMatch(/not found|missing/);
    expect(r.typst.match(/logo\.svg/g)?.length).toBeGreaterThanOrEqual(2);
  });
});

describe("reference-style figures", () => {
  it("take an id and resolve", async () => {
    const r = await build({ "note.md": "See [@fig:x].\n\n![Caption][img]{#fig:x}\n\n[img]: logo.svg\n", "logo.svg": SVG });
    expect(r.typst).not.toContain("{#fig");
    expect(r.typst).toContain('#ref-target("fig:x"');
    expect(r.warnings.join("\n")).not.toContain("no target");
  });
});

describe("wide-table warning", () => {
  it("is silent for a table that fits a landscape page", async () => {
    const cols = 14;
    const t = `| ${Array.from({ length: cols }, (_, i) => `Head${i}`).join(" | ")} |\n|${"---|".repeat(cols)}\n| ${Array.from({ length: cols }, () => "Bengaluru").join(" | ")} |\n`;
    const r = await build({ "note.md": `# T\n\n${t}` });
    expect(r.warnings.join("\n")).not.toContain("card per row");
  });
});

describe("malformed LaTeX", () => {
  it("prints as code with a warning; the document still builds", async () => {
    const r = await build({ "note.md": "# T\n\nA $\\frac{1}$ B $\\hat$ C $\\left( a$ D $\\over$ E $x^2$.\n\n$$a}$$\n\n$$\\binom{n}{k}$$ {#eq:ok}\n" });
    expect(r.warnings.filter((w) => w.includes("printed as code"))).toHaveLength(5);
    expect(r.typst).toContain('#imath("x^2")');
    expect(r.typst).toContain('#ref-target("eq:ok"');
  });

  it("valid forms pass the check", () => {
    for (const tex of ["\\frac{a}{b} % explain { this \\nope", "5\\% \\\\% next row {\n x", "\\frac12", "\\sqrt[3]{x}", "\\begin{matrix} a & b \\\\ c & d \\end{matrix}", "\\left.\\right|", "\\{a\\}", "a \\over b", "\\text{}", "x_{}"]) {
      expect(latexProblem(tex), tex).toBeNull();
    }
  });

  it("comments are not checked; a literal percent is", async () => {
    const r = await build({ "note.md": "$$\n\\frac{a}{b} % explain { this\n$$\n\nAnd $5\\%$ and $\\{ \\% }$.\n" });
    expect(r.warnings.filter((w) => w.includes("printed as code"))).toHaveLength(1);
  });

  it("an id on maths that prints as code says so", async () => {
    const r = await build({ "note.md": "See [@eq:bad].\n\n$$\\frac{a}$$ {#eq:bad}\n" });
    expect(r.warnings.join("\n")).toContain("references to eq:bad print as written");
  });
});

describe("SVG checks Typst relies on", () => {
  it("reject a missing namespace, a bad entity and a repeated attribute", () => {
    expect(svgIntact('<svg width="1"><rect/></svg>')).toBe(false);
    expect(svgIntact('<svg xmlns="http://www.w3.org/2000/svg"><text>a & b</text></svg>')).toBe(false);
    expect(svgIntact('<svg xmlns="http://www.w3.org/2000/svg"><text>&nbsp;</text></svg>')).toBe(false);
    expect(svgIntact('<svg xmlns="http://www.w3.org/2000/svg" width="1" width="2"/>')).toBe(false);
  });

  it("accept predefined, numeric and declared entities", () => {
    expect(svgIntact('<svg xmlns="http://www.w3.org/2000/svg"><text>a &amp; b &#160; &#xA0;</text></svg>')).toBe(true);
    expect(svgIntact('<!DOCTYPE svg [<!ENTITY ns "x">]><svg xmlns="http://www.w3.org/2000/svg"><text>&ns;</text></svg>')).toBe(true);
  });
});

describe("figures in lists and unusual image syntax", () => {
  const PNG = fileURLToPath(new URL("fixtures/vault/attachments/spark-ui.png", import.meta.url));
  it("number and resolve", async () => {
    const png = readFileSync(PNG);
    const r = await build({
      "note.md": "- item\n\n  ![Cap](x.png){#fig:l}\n\n- ![Cap two](x.png){#fig:c}\n\n![Cap see [docs](http://x.com)](x.png){#fig:a}\n\n![Cap](shot(1).png){#fig:b}\n\nSee [@fig:l], [@fig:c], [@fig:a], [@fig:b].\n",
      "x.png": png, "shot(1).png": png,
    });
    expect(r.typst).not.toContain("{#fig");
    if (hasPoppler) expect(r.text.join(" ")).toContain("See Fig. 1, Fig. 2, Fig. 3, Fig. 4.");
  });
});

describe("inline syntax edge cases", () => {
  it("==highlight== wraps formatted text anywhere inside it", async () => {
    const r = await build({ "note.md": "A ==*it*== B ==a *b* c== C ==**a** and **b**== D a == *b* == c\n" });
    expect(r.typst).toContain("#marked[#emph[it]]");
    expect(r.typst).toContain("#marked[a #emph[b] c]");
    expect(r.typst).toContain("#marked[#strong[a] and #strong[b]]");
    expect(r.typst).toContain("a \\=\\= #emph[b] \\=\\= c");
  });

  it("$$ in a code span leaves block ids stripped", async () => {
    const r = await build({ "note.md": "Use `$$` for display.\n\nText one ^id1\n" });
    expect(r.typst).not.toContain("id1");
  });

  it("a heading id in a quote is dropped", async () => {
    const r = await build({ "note.md": "> ## Quoted {#sec-a}\n" });
    expect(r.typst).not.toContain("sec-a");
  });

  it("mailto links show the address once", async () => {
    const r = await build({ "note.md": "[Email Rv](mailto:rv@example.com), [rv@example.com](mailto:rv@example.com), <mailto:a@b.co>.\n" });
    if (hasPoppler) {
      const t = r.text.join(" ");
      expect(t).toMatch(/1\s+rv@example\.com/);
      expect(t).toContain("a@b.co.");
      expect(t).not.toContain("mailto:");
    }
  });

  it("a date with more after it prints as written", () => {
    expect(formatDate("2026-11-02")).toBe("2 November 2026");
    expect(formatDate("2026-11-02 (draft v2)")).toBe("2026-11-02 (draft v2)");
  });
});

describe("diagrams printed as code", () => {
  it("keep their title header", async () => {
    const r = await build({ "note.md": "```mermaid\n---\ntitle: My Flow\n---\nflowchart LR\n  a --> b\n```\n" });
    expect(r.typst).toContain("title: My Flow");
  });
});

describe.skipIf(!hasPoppler)("orientation sections", () => {
  it("a wide table opening a portrait section leaves no blank page", async () => {
    const cols = 5;
    const word = "supercalifragilisticexpialidocious";
    const t = `| ${Array.from({ length: cols }, (_, i) => `Head${i}`).join(" | ")} |\n|${"---|".repeat(cols)}\n| ${Array.from({ length: cols }, () => word).join(" | ")} |\n`;
    const r = await build({ "note.md": `# T\n\n## Sec {.portrait}\n\nIntro.\n\n${t}\n## Next\n\nMore.\n` });
    expect(r.text.filter((p) => p.trim()).every((p) => /\S/.test(p.replace(/\d{3}|mdpdf-combo|\d+/g, "")))).toBe(true);
  });
});

describe("step bodies", () => {
  it("ignore a page break, as other containers do", async () => {
    const r = await build({ "note.md": "# T\n\n### 1. Step\n\nOne.\n\n\\newpage\n\nTwo.\n" });
    expect(r.typst).not.toContain("#pagebreak");
  });
});

describe("warnings", () => {
  it("are not repeated", async () => {
    const r = await build({ "note.md": "# T\n\n## See [@fig:none]\n\nText.\n" }, { toc: true });
    expect(r.warnings.filter((w) => w.includes("fig:none"))).toHaveLength(1);
  });
});
