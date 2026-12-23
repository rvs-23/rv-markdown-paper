// Pagination promises, checked from positions the template records in debug mode.
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prepare } from "../src/convert.js";
import { compile, queryPositions, type Position } from "../src/render.js";
import { loadTokens } from "../src/theme.js";
import { SAMPLES } from "./samples.js";

const tokens = loadTokens();
const dir = mkdtempSync(join(tmpdir(), "mdpdf-layout-"));

/** A long lesson: sections with tall cues, code, tables and questions. */
function longLesson(): string {
  const parts = ["---\ntype: lesson\nlocator: Long\nseries: Test\n---\n# A long lesson\n"];
  for (let i = 1; i <= 14; i++) {
    parts.push(`## Section ${i}: ${"word ".repeat(i % 4)}title`);
    for (let c = 0; c < (i % 3) + 1; c++) {
      parts.push(`:::margin\n**Term ${i}.${c}** ${"A cue that runs over several lines in the narrow column. ".repeat((i % 4) + 1)}\n:::`);
    }
    parts.push("Body text. ".repeat(20 + (i % 5) * 25));
    if (i % 3 === 0) parts.push("```python\n" + Array.from({ length: 8 }, (_, k) => `x${k} = ${k}`).join("\n") + "\n```");
    if (i % 4 === 0) parts.push("| Stage | Tasks | Time |\n| --- | ---: | ---: |\n| map | 200 | 2.5 s |\n| reduce | 16 | 41 min |");
    if (i % 5 === 0) parts.push(`### Step ${i}\n\nMore text. `.repeat(3));
  }
  parts.push("## Knowledge check");
  for (let q = 1; q <= 6; q++) parts.push(`${q}. Question ${q}?\n\n> [!check]- Answer\n> ${"An answer that is several lines long in the cue. ".repeat(3)}`);
  parts.push("> [!summary]\n> A closing summary.");
  return parts.join("\n\n") + "\n";
}

async function positions(path: string, flags: Record<string, string> = {}): Promise<Position[]> {
  const p = await prepare(path, flags, null);
  return queryPositions(p.typst, p.root);
}

function bottomLimit(size: "A4" | "A5"): number {
  const pg = tokens.page[size];
  const ptPerMm = 72 / 25.4;
  return (pg.height - pg.side) * ptPerMm;
}

describe("pagination", () => {
  const long = join(dir, "long.md");
  writeFileSync(long, longLesson());

  for (const size of ["A4", "A5"] as const) {
    it(`every cue ends on its row's page (${size})`, async () => {
      const pos = await positions(long, { "page-size": size });
      const rows = pos.filter((p) => p.kind === "row");
      expect(rows.length).toBeGreaterThan(20);
      for (const r of rows) {
        const end = pos.find((p) => p.kind === "cue-end" && p.id === r.id);
        expect(end, `row ${r.id}`).toBeDefined();
        expect(end!.page, `row ${r.id} cue runs on`).toBe(r.page);
      }
    });
  }

  for (const [name, path] of Object.entries(SAMPLES)) {
    it(`no heading is stranded at a page bottom: ${name}`, async () => {
      const pos = await positions(path);
      const keep = tokens.component.keepWithNext;
      for (const h of pos.filter((p) => p.kind === "heading")) {
        expect(h.y + keep, `heading on page ${h.page} at ${h.y.toFixed(0)} pt`).toBeLessThanOrEqual(bottomLimit("A4") + 1);
      }
    });
  }
});

describe("short tables", () => {
  it("move whole instead of leaving a row on the next page", async () => {
    const table = "| When | Amount |\n|---|---|\n" + Array.from({ length: 6 }, (_, i) => `| Row ${i} | ${i} |`).join("\n");
    // With 24–26 filler lines a splittable table breaks across the page; sweep around that.
    for (let lines = 20; lines <= 30; lines += 2) {
      const file = join(dir, `table-${lines}.md`);
      writeFileSync(file, `# T\n\n${Array.from({ length: lines }, (_, i) => `Filler line ${i}.`).join("\n\n")}\n\n${table}\n`);
      const pos = await positions(file);
      const start = pos.find((p) => p.kind === "table")!;
      const end = pos.find((p) => p.kind === "table-end")!;
      expect(end.page, `${lines} filler lines`).toBe(start.page);
    }
  });
});

describe("lead-ins and long tables", () => {
  const rows = (n: number) => "| A | B |\n|---|---|\n" + Array.from({ length: n }, (_, i) => `| Row ${i} | ${i} |`).join("\n");
  const filler = (n: number) => Array.from({ length: n }, (_, i) => `Filler line ${i}.`).join("\n\n");

  it("a bold label or a colon line stays on the page of the block it introduces", async () => {
    for (const lead of ["**hogu**", "They are built the same way:"]) {
      for (let lines = 20; lines <= 30; lines++) {
        const file = join(dir, `lead-${lines}.md`);
        writeFileSync(file, `# T\n\n${filler(lines)}\n\n${lead}\n\n${rows(12)}\n`);
        const pos = await positions(file);
        const label = pos.find((p) => p.kind === "lead-in")!;
        const table = pos.find((p) => p.kind === "table")!;
        expect(table.page, `${lead} after ${lines} lines`).toBe(label.page);
      }
    }
  });

  it("a long table never starts with fewer than its first rows on the page", async () => {
    const rowPt = 18;
    for (let lines = 20; lines <= 30; lines++) {
      const file = join(dir, `long-${lines}.md`);
      writeFileSync(file, `# T\n\n${filler(lines)}\n\n${rows(15)}\n`);
      const pos = await positions(file);
      const table = pos.find((p) => p.kind === "table")!;
      // Room for the header and 3 rows below the table's start (tokens: table.keepRows).
      expect(table.y + rowPt * 4, `${lines} filler lines`).toBeLessThanOrEqual(bottomLimit("A4"));
    }
  });
});


/** Words on the same line whose boxes overlap, read from the PDF with poppler's pdftotext. */
function overlaps(pdf: string): string[] {
  const html = execFileSync("pdftotext", ["-bbox", pdf, "-"], { encoding: "utf8" });
  const bad: string[] = [];
  // Page by page: words on different pages can share a line position.
  for (const page of html.split("</page>")) {
    const words = [...page.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="[\d.]+">([^<]*)<\/word>/g)]
      .map((m) => ({ x0: +m[1]!, y: +m[2]!, x1: +m[3]!, w: m[4]! }));
    for (const a of words) {
      for (const b of words) {
        if (a === b || Math.abs(a.y - b.y) > 1 || b.x0 <= a.x0) continue;
        if (b.x0 < a.x1 - 0.5) bad.push(`${a.w} / ${b.w}`);
      }
    }
  }
  return bad;
}

const hasPoppler = (() => {
  try {
    execFileSync("pdftotext", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

describe.skipIf(!hasPoppler)("wide tables", () => {
  const table = (cols: number, word: (i: number) => string) =>
    `| ${Array.from({ length: cols }, (_, i) => `Head ${i}`).join(" | ")} |\n|${"---|".repeat(cols)}\n` +
    Array.from({ length: 3 }, () => `| ${Array.from({ length: cols }, (_, i) => word(i)).join(" | ")} |`).join("\n");

  for (const [name, md] of [
    ["14 columns of real words", table(14, (i) => ["Godrej Florenne Premia", "Villa G+3, tier 1", "₹13,543", "1.05", "Discount"][i % 5]!)],
    ["20 columns of long words", table(20, (i) => `Valuation${i}`)],
  ] as const) {
    it(`keep every cell's text inside its column: ${name}`, async () => {
      const sub = mkdtempSync(join(dir, "wide-"));
      const file = join(sub, "note.md");
      writeFileSync(file, `# T\n\n${md}\n`);
      const p = await prepare(file, {}, null);
      await compile(p.typst, p.root, join(sub, "out.pdf"));
      expect(overlaps(join(sub, "out.pdf"))).toEqual([]);
    });
  }
});

describe.skipIf(!hasPoppler)("lists in cues", () => {
  const lesson = [
    "---\ntype: lesson\n---\n# T\n\n## Part\n",
    ":::margin\n- alpha\n- longest item\n\n:::\n\n:::margin\n1. gamma\n:::\n\nBody text.\n",
    "1. Question?\n\n> [!check]- Answer\n> - delta\n",
  ].join("\n");
  /** The words of a PDF with their left and right edges, in pt. */
  const words = async (flags: Record<string, string>, md = lesson) => {
    const vault = mkdtempSync(join(tmpdir(), "mdpdf-cue-"));
    writeFileSync(join(vault, "note.md"), md);
    const p = await prepare(join(vault, "note.md"), flags, null);
    const out = join(vault, "out.pdf");
    await compile(p.typst, p.root, out);
    const html = execFileSync("pdftotext", ["-bbox", out, "-"], { encoding: "utf8" });
    return [...html.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="[\d.]+">([^<]*)<\/word>/g)]
      .map((m) => ({ x0: +m[1]!, y: +m[2]!, x1: +m[3]!, w: m[4]! }));
  };

  it.each(["left", "right"])("a %s cue keeps each marker beside its text", async (side) => {
    const all = await words({ "cue-side": side });
    // The side option took effect: the heading sits on that side of the body.
    expect(all.find((x) => x.w === "Part")!.x0 < all.find((x) => x.w === "Body")!.x0).toBe(side === "left");
    const at = (w: string) => all.find((x) => x.w === w)!;
    for (const w of ["alpha", "longest", "gamma", "delta"]) {
      const text = at(w);
      const marker = all.filter((x) => Math.abs(x.y - text.y) < 6 && x.x1 <= text.x0).sort((a, b) => b.x1 - a.x1)[0]!;
      expect(text.x0 - marker.x1, w).toBeLessThan(20);
    }
    // Items share one left edge.
    expect(at("alpha").x0).toBeCloseTo(at("longest").x0, 1);
    // In a left cue, the longest line reaches the column's right edge, as the heading does.
    if (side === "left") expect(Math.abs(at("item").x1 - at("Part").x1)).toBeLessThan(1.5);
  });

  it.each(["left", "right"])("a word wider than a %s cue breaks instead of running out of it", async (side) => {
    const long = "a_very_long_unbroken_identifier_name_here_ok";
    const md = `---\ntype: lesson\n---\n# T\n\n## ${"heading".repeat(6)}\n\n:::margin\n${long}\n\n- ${long}\n- \`${long}\`\n:::\n\nBody.\n\n1. Q?\n\n> [!check]- Answer\n> ${"answer".repeat(8)}\n`;
    const all = await words({ "cue-side": side }, md);
    const cue = tokens.page.A4.cue * (72 / 25.4);
    for (const w of all.filter((x) => /heading|very|identifier|answer/.test(x.w))) expect(w.x1 - w.x0, w.w).toBeLessThan(cue + 1);
  });
});
