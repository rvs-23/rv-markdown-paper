// Inputs from the November 2026 code and design reviews; each once broke the build or lost content.
import { describe, expect, it } from "vitest";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { prepare } from "../src/convert.js";
import { compile } from "../src/render.js";
import { preprocess } from "../src/parse/markdown.js";
import { wrapCode } from "../src/generate/code-wrap.js";

const PNG = fileURLToPath(new URL("fixtures/vault/attachments/spark-ui.png", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "mdpdf-hard-"));
let n = 0;

/** A fresh vault holding `files`; renders `note.md` (unless `compileIt` is false). */
async function render(files: Record<string, string | Buffer>, flags: Record<string, string | boolean> = {}, compileIt = true) {
  const vault = join(dir, String(++n));
  mkdirSync(join(vault, ".obsidian"), { recursive: true });
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(join(vault, name, ".."), { recursive: true });
    writeFileSync(join(vault, name), body);
  }
  const p = await prepare(join(vault, "note.md"), flags, null);
  let warnings = [...p.warnings];
  let pages = 0;
  if (compileIt) {
    const out = join(vault, "out.svg");
    warnings = [...warnings, ...(await compile(p.typst, p.root, out)).warnings];
    pages = readdirSync(vault).filter((f) => f.endsWith(".svg")).length;
  }
  return { typst: p.typst, warnings, pages, vault };
}

describe("vault boundary", () => {
  it("a symlinked file or folder leading out of the vault is not read", async () => {
    const outside = join(dir, "outside");
    mkdirSync(outside, { recursive: true });
    writeFileSync(join(outside, "secret.md"), "SENTINELOUTSIDE7319\n");
    const vault = join(dir, "linked");
    mkdirSync(join(vault, ".obsidian"), { recursive: true });
    symlinkSync(join(outside, "secret.md"), join(vault, "link.md"));
    symlinkSync(outside, join(vault, "other"));
    writeFileSync(join(vault, "note.md"), "![[link]]\n\n![[other/secret]]\n");
    const p = await prepare(join(vault, "note.md"), {}, null);
    expect(p.typst).not.toContain("SENTINELOUTSIDE7319");
  });
});

describe("content is kept", () => {
  it("reference-style links and images resolve", async () => {
    const r = await render({
      "note.md": "Before ![Chart|120][img] after.\n\n[Visit docs][docs] and [docs][] and [docs].\n\n[img]: chart.png\n[docs]: https://example.com/docs\n",
      "chart.png": readFileSync(PNG),
    });
    expect(r.typst).toContain("inline-image(read(\"/chart.png\"");
    expect(r.typst.match(/#link-note\("https:\/\/example.com\/docs"\)/g)).toHaveLength(3);
  });

  it("a section embed keeps footnotes defined after the section", async () => {
    const r = await render({
      "note.md": "![[Other#Part]]\n",
      "Other.md": "## Part\n\nText[^a].\n\n## Later\n\nMore.\n\n[^a]: Needed definition.\n",
    });
    expect(r.typst).toContain("Needed definition");
    expect(r.typst).not.toContain("[^a]");
  });

  it("a ^ in display maths is not a block id", () => {
    expect(preprocess("$$\nE = m c ^2\n$$\nText ^block-1")).toBe("$$\nE = m c ^2\n$$\nText");
  });

  it("comments stay inside indented code, and go from list continuations", () => {
    expect(preprocess("Para.\n\n    code 50%% and %%x%% done\n")).toContain("50%% and %%x%% done");
    expect(preprocess("- item\n\n    more %%hidden%% text\n")).toBe("- item\n\n    more  text\n");
  });

  it("a :::margin title prints", async () => {
    const r = await render({ "note.md": "---\ntype: lesson\n---\n## A\n\n:::margin[Generator]\nA function.\n:::\n\nBody.\n" });
    expect(r.typst).toContain("#strong[Generator] A function");
  });

  it("inline HTML warns once per tag", async () => {
    const r = await render({ "note.md": "Press <span>Ctrl</span> now.<!-- quiet -->\n" });
    expect(r.warnings.filter((w) => w.startsWith("HTML dropped"))).toEqual(["HTML dropped: <span>"]);
  });
});

describe("ordinary input builds", () => {
  it("an all-empty table", async () => {
    const r = await render({ "note.md": "|  |  |\n|---|---|\n|  |  |\n" });
    expect(r.pages).toBe(1);
  });

  it("an empty link prints its text", async () => {
    const r = await render({ "note.md": "A [placeholder]() link.\n" });
    expect(r.typst).toContain("A placeholder link");
  });

  it("damaged and truncated images warn instead of failing", async () => {
    const bad = Buffer.from(readFileSync(PNG));
    bad[bad.length - 20] = bad[bad.length - 20]! ^ 0xff;
    const r = await render({
      "note.md": "![a](bad.png)\n\n![b](short.png)\n",
      "bad.png": bad,
      "short.png": Buffer.from("\x89PNG\r\n\x1a\n", "latin1"),
    });
    expect(r.warnings.filter((w) => w.includes("image not readable"))).toHaveLength(2);
  });

  it("a lesson heading footnote cited again survives the running head", async () => {
    const filler = Array.from({ length: 60 }, (_, i) => `Line ${i} of filler text that runs the section onto a second page.`).join("\n\n");
    const r = await render({ "note.md": `---\ntype: lesson\n---\n## Intro[^a]\n\n${filler}\n\nAgain[^a].\n\n[^a]: The note.\n` });
    expect(r.pages).toBeGreaterThan(1);
  });
});

describe("structure and numbering", () => {
  it("a lesson footnote belongs to its first citation in reading order", async () => {
    const r = await render({ "note.md": "---\ntype: lesson\n---\n## One\n\nBody cites[^a].\n\n## Two[^a]\n\nMore.\n\n[^a]: The note.\n" }, {}, false);
    expect(r.typst.indexOf("#note(")).toBeLessThan(r.typst.indexOf("#note-again("));
  });

  it("an empty section-numbers key turns numbering on", async () => {
    const r = await render({ "note.md": "---\nsection-numbers:\n---\n## First\n" }, {}, false);
    expect(r.typst).toContain('num: "1"');
  });

  it("an embedded note's sections don't take a number", async () => {
    const r = await render({ "note.md": "## A\n\n![[Other]]\n\n## B\n", "Other.md": "# Inner\n\nText.\n" }, { "section-numbers": true }, false);
    expect(r.typst.match(/num: "(\d)"/g)).toEqual(['num: "1"', 'num: "2"']);
  });

  it("a --- closing a numbered step travels with the next heading", async () => {
    const r = await render({ "note.md": "### 1. Step\n\nDo it.\n\n---\n\n## Next\n" }, {}, false);
    expect(r.typst).toMatch(/rule: true[^\n]*\)\[Next\]/);
    expect(r.typst).not.toContain("#hrule()");
  });
});

describe("typography", () => {
  it("adjacent footnote markers get a separator", async () => {
    const r = await render({ "note.md": "See [guide](https://x.org)[^a].\n\n[^a]: Note.\n" }, {}, false);
    expect(r.typst).toContain("]#note-sep()#note(");
  });

  it("a number keeps its unit", async () => {
    const r = await render({ "note.md": "# A 10 GB file\n\nTook 5 ms, not 5 mins or 3 apples.\n" }, {}, false);
    expect(r.typst).toContain("10 GB");
    expect(r.typst).toContain("5 ms");
    expect(r.typst).toContain("5 mins");
    expect(r.typst).toContain("3 apples");
  });

  it("a long header label doesn't squeeze the other columns", async () => {
    const r = await render({ "note.md": "| Year | Florenne Premia, GHF (₹5.45 Cr incl. GST) |\n|---|---|\n| At possession | ₹52 L |\n" }, {}, false);
    const mins = /#md-table\(\([^)]*\), \(([^)]*)\)/.exec(r.typst)![1]!.split(",").map(Number);
    // The label's longest word, not the whole label, sets its minimum width.
    expect(mins[1]).toBeLessThan(80);
    expect(r.typst).toContain("₹52\u00A0L");
  });

  it("code wraps at a space and leaves no scrap", () => {
    const w = wrapCode('            for a, b in chunks("corpus.txt", os.cpu_count())]', 50);
    expect(w.lines).toEqual(['            for a, b in chunks("corpus.txt",', "              os.cpu_count())]"]);
  });
});

describe("review 2026-11-09", () => {
  it("outside a vault the folder name prints once, in the header", async () => {
    const sub = mkdtempSync(join(dir, "novault-"));
    writeFileSync(join(sub, "note.md"), "# T\n\nBody.\n");
    const p = await prepare(join(sub, "note.md"), {}, null);
    expect(p.typst).toMatch(/series: none/);
  });

  it("an annotated number cell stays in the mono face", async () => {
    const r = await render({ "note.md": "| Factor | Value |\n|---|---|\n| Premia | 1.05 · 1.00 · 0.80 (+ ₹8.5 L) |\n| Range | 5–11% |\n" }, {}, false);
    expect(r.typst.match(/#cell-data\[/g)).toHaveLength(2);
  });
});

describe("review 2026-12-22", () => {
  it("dollar signs in a heading and intro line above a table print as written", async () => {
    const r = await render({ "note.md": "## Revenue ($'000) and $&\n\nUse `$$`:\n\n| a | b |\n|---|---|\n| 1 | 2 |\n" });
    expect(r.typst).toContain("[Revenue \\(\\$'000) and \\$&]");
    expect(r.typst).toContain('Use #icode("$$"):');
  });

  it("an unclosed %% prints as text with a warning, and keeps the rest of the note", async () => {
    const r = await render({ "note.md": "A %%gone%% b.\n\nUses 100%% here.\n\n## After\n\nKept.\n" }, {}, false);
    expect(r.typst).not.toContain("gone");
    expect(r.typst).toContain("Uses 100%% here");
    expect(r.typst).toContain("Kept");
    expect(r.warnings).toEqual(['odd number of %% marks, so the last prints as text (a stray one may be further up): "%% here."']);
  });

  it("an unclosed %% before a code block leaves the block whole", () => {
    const src = "a %% b\n\n```\ncode ^id\n```\n\nEnd ^id";
    expect(preprocess(src)).toBe("a %% b\n\n```\ncode ^id\n```\n\nEnd");
  });

  it("a one-line triple-backtick span doesn't open a fence", () => {
    expect(preprocess("```npm run dev``` starts it %%a%%\n\n%%private%%\n\nEnd ^blk")).toBe("```npm run dev``` starts it \n\n\n\nEnd");
  });

  it("a footnote keeps its lists, code, tables and paragraphs", async () => {
    const wide = `| ${"col | ".repeat(14)}\n    |${"---|".repeat(14)}\n    | ${"Establishment | ".repeat(14)}`;
    const r = await render({
      "note.md": `A[^a] b[^b] c[^c].\n\n[^a]: Before:\n\n    - item\n\n    1. one\n\n[^b]: See:\n\n    \`\`\`sh\n    ${"x".repeat(300)}\n    \`\`\`\n\n[^c]: First.\n\n    Second.\n\n    ${wide}\n`,
    });
    // Typst warns when it drops a block; a table there must not try to start a landscape page.
    expect(r.warnings.filter((w) => /block may not occur|converge/.test(w))).toEqual([]);
    expect(r.typst).toMatch(/First\\\.\n\nSecond\\\./);
    expect(r.typst).toContain("can-flip: false");
  });

  it("a footnote is set the same wherever it is cited", async () => {
    const defs = `[^l]:\n\n    1. alpha\n\n    > [!tip]\n    > Said.\n\n    \`\`\`\n    ${"word ".repeat(16)}end\n    \`\`\`\n`;
    const body = (typst: string) => /#note\("[^"]+"\)\[([\s\S]*?cont: \([^)]*\)\))\]/.exec(typst)?.[1];
    const plain = body((await render({ "note.md": `Text[^l].\n\n${defs}` })).typst);
    expect(plain).toContain("#num-list(depth: 0");
    expect(plain).toContain("cont: ()");
    for (const cite of ["1. item\n   - deeper[^l]", "> [!note]\n> Text[^l].", "| a[^l] | b |\n|---|---|\n| 1 | 2 |"]) {
      expect(body((await render({ "note.md": `${cite}\n\n${defs}` })).typst)).toBe(plain);
    }
    const cue = await render({ "note.md": `## S\n\n:::margin\nCue[^l]\n:::\n\nBody.\n\n${defs}` }, { type: "lesson" });
    expect(body(cue.typst)).toBe(plain);
  });

  it("a footnote with a table, cited in a table header, is defined once", async () => {
    const r = await render({ "note.md": `| Col[^t] | Other[^u] |\n|---|---|\n${"| a | b |\n".repeat(90)}\nAgain[^t] and[^u].\n\n[^t]: See:\n\n    | x | y |\n    |---|---|\n    | 1 | 2 |\n\n[^u]: Plain.\n` });
    expect(r.typst.match(/#note\("mdpdf-fn-t"\)/g)).toHaveLength(1);
    expect(r.typst).toMatch(/notes: \[#note\("mdpdf-fn-t"\)[\s\S]*#note\("mdpdf-fn-u"\)/);
  });

  it("an embed of another file type prints its name, not its contents", async () => {
    const r = await render({
      "note.md": "![[board.canvas]]\n\n![[photo.heic]]\n\n![[v1.2 plan]]\n\n![[long]]\n",
      "board.canvas": '{"text":"SENTINEL"}',
      "photo.heic": Buffer.from([0, 255, 1, 254]),
      "v1.2 plan.md": "Dotted note body.\n",
      "long.md": "Plain note body.\n",
    });
    expect(r.typst).not.toContain("SENTINEL");
    expect(r.typst).toContain('#file-ref("board.canvas")');
    expect(r.typst).toContain('#file-ref("photo.heic")');
    expect(r.typst).toContain("Dotted note body");
    expect(r.typst).toContain("Plain note body");
    expect(r.warnings.filter((w) => w.includes("only its name prints"))).toHaveLength(2);
  });
});

describe("review 2026-12-22, findings 7 to 10", () => {
  it("an embedded note with invalid front matter prints its body and names the note", async () => {
    const r = await render({ "note.md": "Before.\n\n![[broken]]\n\nAfter.\n", "broken.md": "---\ntitle: a: b: [c\n---\nEmbedded body.\n" });
    expect(r.typst).toContain("Embedded body");
    expect(r.typst).toContain("After");
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toMatch(/^embed broken: front matter is not valid YAML: .*line 1, column 8$/);
  });

  it("invalid front matter in the note itself still stops the run", async () => {
    await expect(render({ "note.md": "---\ntitle: a: b: [c\n---\nBody.\n" }, {}, false)).rejects.toThrow("front matter is not valid YAML");
  });

  it("a logo Typst can't decode warns and is left out, from the flag or front matter", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width=10 height="10"><rect width="5" height="5"/></svg>';
    const fm = await render({ "note.md": "---\nlogo: bad.svg\n---\nBody.\n", "bad.svg": svg });
    const flag = await render({ "note.md": "Body.\n" }, { logo: join(fm.vault, "bad.svg") });
    for (const r of [fm, flag]) {
      expect(r.typst).toContain("logo: none");
      expect(r.warnings).toEqual([expect.stringMatching(/^logo can't be drawn: .*bad\.svg /)]);
    }
  });

  it("an SVG logo with a long comment before its root prints", async () => {
    const svg = `<?xml version="1.0"?>\n<!-- ${"licence ".repeat(400)}-->\n<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="5" height="5"/></svg>`;
    const r = await render({ "note.md": "---\nlogo: long.svg\n---\nBody.\n", "long.svg": svg });
    expect(r.warnings).toEqual([]);
    expect(r.typst).toContain('logo-format: "svg"');
  });

  it("code wraps to the width its container leaves it", async () => {
    const code = `\`\`\`\n${"x".repeat(600)}\n\`\`\``;
    const pad = (k: number) => code.replace(/^/gm, " ".repeat(k));
    // An unbroken run is cut at the limit, so the longest line is the room in characters.
    const longest = async (md: string, type = "default") => {
      const r = await render({ "note.md": md }, { type }, false);
      const src = /#code-block\(\d+, "([^"]*)"/.exec(r.typst)![1]!;
      return Math.max(...src.split("\\n").map((l) => l.length));
    };
    const bullet = await longest(`- a\n  - b\n    - c\n\n${pad(6)}`);
    expect(await longest(`1. a\n   1. b\n      1. c\n\n${pad(9)}`)).toBeLessThan(bullet);
    expect(await longest(`> a\n>\n${code.replace(/^/gm, "> ")}`)).toBeLessThan(await longest(code));
    expect(await longest(`## K\n\n1. Q\n\n${pad(3)}\n\n> [!answer]- A\n> Yes.`, "lesson")).toBeLessThan(await longest(`## K\n\n${code}`, "lesson"));
  });
});

describe("review 2026-12-22, findings 11 to 15", () => {
  it("a link to a heading jumps there, by GitHub's name or Obsidian's, with no footnote", async () => {
    const r = await render({
      "note.md": "# The title\n\n[a](#my-heading-two) [b](#My%20Heading%2C%20two!) [[#My Heading, two!]] [[#Sub|c]] [d](#twice-1) [e](#the-title) [f](#über-uns) [g](#twice)\n\n## My Heading, two!\n\n### Sub\n\n## Twice\n\n## Twice\n\n> [!note] N\n> ## Über uns\n",
    });
    expect(r.warnings).toEqual([]);
    expect(r.typst).not.toContain("#link-note(");
    const jumps = [...r.typst.matchAll(/#jump\("([^"]+)"(?:, under: true)?\)\[([^\]]*)\]/g)].map((m) => [m[2], m[1]]);
    const at = (heading: string) => new RegExp(`#anchor\\("([^"]+)"\\)${heading}`).exec(r.typst)![1];
    expect(jumps.slice(0, 4).map((j) => j[1])).toEqual([at("My Heading"), at("My Heading"), at("My Heading"), at("Sub")]);
    expect(jumps[3]![0]).toBe("c");
    const twice = [...r.typst.matchAll(/#anchor\("([^"]+)"\)Twice/g)].map((m) => m[1]);
    expect(twice).toHaveLength(2);
    expect(jumps.slice(4).map((j) => j[1])).toEqual([twice[1], at("The title"), at("Über uns"), twice[0]]);
  });

  it("only a heading something links to carries a marker", async () => {
    const r = await render({ "note.md": "# T\n\n[a](#one)\n\n## One\n\n## Two\n" }, {}, false);
    expect(r.typst.match(/#anchor\(/g)).toHaveLength(1);
    expect(r.typst).toMatch(/#anchor\("[^"]+"\)One/);
  });

  it("a link with no matching heading prints its text and warns", async () => {
    const r = await render({ "note.md": "[gone](#nowhere) [top](#) [odd](#100%)\n" });
    expect(r.typst).toContain("gone top odd");
    expect(r.typst).not.toMatch(/#jump\(|#link-note\(/);
    expect(r.warnings).toEqual(["#nowhere", "#100%"].map((u) => `link to ${u}: no heading has that name, so only its text prints`));
  });

  it("a link to a heading that doesn't print, in a folded callout, still builds", async () => {
    const r = await render({ "note.md": "[in](#hidden)\n\n> [!note]- Folded\n> ## Hidden\n" });
    expect(r.pages).toBe(1);
  });

  it("an embedded note's links stay inside it, each time it is embedded", async () => {
    const r = await render({ "note.md": "## Part\n\n![[sub]]\n\n![[sub]]\n\n[x](#part)\n", "sub.md": "[y](#part)\n\n## Part\n" });
    const ids = (name: string) => [...r.typst.matchAll(new RegExp(`#${name}\\("([^"]+)"`, "g"))].map((m) => m[1]);
    const [own, first, second] = ids("anchor");
    expect(new Set(ids("anchor")).size).toBe(3);
    expect(ids("jump")).toEqual([first, second, own]);
  });

  it("a front matter title doesn't take a section's name", async () => {
    const r = await render({ "note.md": "---\ntitle: Setup\n---\n[a](#setup)\n\n## Setup\n" }, {}, false);
    expect(r.typst).toMatch(/#anchor\("[^"]+"\)Setup\]/);
    expect(r.typst).toContain("#title-block([Setup]");
  });

  it("HTML in a heading is left out of its name", async () => {
    const r = await render({ "note.md": "[a](#press-k-now) [b](#note-new)\n\n## Press <kbd>K</kbd> now\n\n## Note <sup>new</sup><!-- c -->\n" });
    expect(r.warnings).toEqual([]);
    expect(r.typst.match(/#jump\(/g)).toHaveLength(2);
  });

  it("a link whose text is a file name prints without a link", async () => {
    const r = await render({ "note.md": "[notes.md](notes.md)\n" });
    expect(r.typst).toContain('#url-text(none, "notes.md")');
  });

  it("a bare URL is a link, and one too long for Typst still prints", async () => {
    const long = `https://example.com/${"x".repeat(8000)}`;
    const r = await render({ "note.md": `See https://example.com/a and <me@example.com>.\n\n[long](${long})\n` });
    expect(r.typst).toContain('#url-text("https://example.com/a", "https://example.com/a")');
    expect(r.typst).toContain('#url-text("mailto:me@example.com", "me@example.com")');
    expect(r.pages).toBeGreaterThan(0);
  });

  it("a logo in the vault is read from disk", async () => {
    const r = await render({ "note.md": "---\nlogo: art/brand.png\n---\nBody.\n", "art/brand.png": readFileSync(PNG) });
    expect(r.typst).toContain('logo: read("/art/brand.png", encoding: none), logo-format: "png"');
  });

  it("the missing-character warning covers what prints, and only that", async () => {
    const r = await render({
      "note.md": "---\ntitle: 題\nauthor: 作\n---\nText[^註]. %%評%%\n\n![[sub]]\n\n![](圖.png)\n\n[^註]: Note.\n",
      "sub.md": "---\ntitle: 不\n---\n本\n",
      "圖.png": readFileSync(PNG),
    });
    const w = r.warnings.filter((x) => x.startsWith("no bundled font covers"));
    expect(w).toHaveLength(1);
    expect([...w[0]!.matchAll(/(.) \(U\+/gu)].map((m) => m[1]).sort()).toEqual(["作", "本", "題"].sort());
  });

  it("pages left from a longer export are reported", async () => {
    const vault = join(dir, "stale");
    mkdirSync(vault);
    const out = join(vault, "out.svg");
    const pages = (n: number) => Array.from({ length: n }, () => "#page[x]").join("\n");
    expect((await compile(pages(4), vault, out)).stale).toEqual([]);
    writeFileSync(join(vault, "out-2024.svg"), "");
    expect((await compile(pages(2), vault, out)).stale).toEqual([join(vault, "out-3.svg"), join(vault, "out-4.svg")]);
  });

  it("a stray $$ ends with its paragraph", () => {
    expect(preprocess("Costs $$ a lot.\n\nText ^id\n\n> a $$ b\n>\n> Quoted ^id")).toBe("Costs $$ a lot.\n\nText\n\n> a $$ b\n>\n> Quoted");
    // A block opens at a line that starts with `$$`, whatever came before it.
    for (const before of ["## Cost in $$", "Cost $$ stray"]) expect(preprocess(`${before}\n$$\nE = mc ^2\n$$\n\nText ^id`)).toBe(`${before}\n$$\nE = mc ^2\n$$\n\nText`);
    expect(preprocess("## Cost in $$\nText ^id")).toBe("## Cost in $$\nText");
    // Real maths keeps its superscripts, blank lines in a block included.
    for (const src of ["$$\na ^2\n\nb ^2\n$$", "- $$\n  a ^2\n\n  b ^2\n  $$", "Text $$a\n+ b ^2\n$$ end"]) expect(preprocess(src)).toBe(src);
  });
});

describe("printing fixes, December 2026", () => {
  it("an SVG with a long comment before its root prints, wherever it is used", async () => {
    const svg = `<!-- ${"x".repeat(3000)} -->\n<svg xmlns="http://www.w3.org/2000/svg" width="80" height="30"><rect width="80" height="30"/></svg>`;
    const md = "![A](c.svg)\n\n![[c.svg|60]]\n\nIn ![](c.svg) a line, ![[c.svg]] too.\n\n![[Other]]\n";
    const r = await render({ "note.md": md, "c.svg": svg, "Other.md": "![B](c.svg)\n" });
    expect(r.warnings).toEqual([]);
    expect(r.typst).not.toContain("#missing-ref");
    // A broken SVG still warns instead of stopping the build.
    const bad = await render({ "note.md": "![A](b.svg)\n", "b.svg": "<svg xmlns='http://www.w3.org/2000/svg' width='0' height='0'></svg>" });
    expect(bad.warnings.join()).toContain("can't be drawn");
  });

  it("Vmatrix prints as maths, and a formula that fails is quoted as written", async () => {
    const ok = await render({ "note.md": "$$\n\\begin{Vmatrix} a & b \\\\ c & \\frac{1}{2} \\end{Vmatrix} = 2\n$$\n\nInline $\\begin{Vmatrix} a \\end{Vmatrix}$.\n" });
    expect(ok.warnings).toEqual([]);
    expect(ok.typst).toContain("#display-math(");
    const bad = await render({ "note.md": "$\\begin{Vmatrix} \\nosuchcommand \\end{Vmatrix}$\n" });
    expect(bad.typst).toMatch(/#icode\("\$\\\\begin\{Vmatrix\}/);
  });

  it("A5 code in a container uses the width A5 leaves it", async () => {
    // The insets shrink on A5, so each container costs fewer columns than on A4.
    const code = `\`\`\`\n${"x".repeat(600)}\n\`\`\``;
    const cols = async (md: string, size: string) => {
      const r = await render({ "note.md": md }, { "page-size": size }, false);
      return Math.max(.../#code-block\(\d+, "([^"]*)"/.exec(r.typst)![1]!.split("\\n").map((l) => l.length));
    };
    const lost = async (md: string, size: string) => (await cols(code, size)) - (await cols(md, size));
    const inCallout = `> [!tip]\n${code.replace(/^/gm, "> - ").replace(/\n> - /g, "\n>   ")}`;
    expect(await lost(inCallout, "A5")).toBeLessThan(await lost(inCallout, "A4"));
  });
});
