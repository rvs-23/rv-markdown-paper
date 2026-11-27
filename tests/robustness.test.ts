// Inputs that used to abort the build, hang the walk or exit 2 on valid notes.
import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prepare, formatDate } from "../src/convert.js";
import { compile } from "../src/render.js";
import { FileIndex } from "../src/prepare/vault.js";
import { uncovered } from "../src/prepare/coverage.js";
import { resolveOptions } from "../src/options.js";

const dir = mkdtempSync(join(tmpdir(), "mdpdf-rob-"));
let n = 0;

function note(md: string, setup?: (d: string) => void): string {
  const d = join(dir, String(++n));
  mkdirSync(d);
  setup?.(d);
  const file = join(d, "note.md");
  writeFileSync(file, md);
  return file;
}

describe("robustness", () => {
  it("a corrupt image warns and the render still succeeds", async () => {
    const file = note("![](bad.png)\n\n![[bad.png]]\n", (d) => writeFileSync(join(d, "bad.png"), "not an image"));
    const p = await prepare(file, {}, null);
    // Both references name the same file: one warning.
    expect(p.warnings.filter((w) => w.startsWith("image not readable: bad.png"))).toHaveLength(1);
    await compile(p.typst, p.root, join(dir, `${n}`, "out.svg"));
  });

  it("a vault with a symlink loop resolves quickly", () => {
    const d = join(dir, "vault");
    mkdirSync(join(d, ".obsidian"), { recursive: true });
    mkdirSync(join(d, "a", "b"), { recursive: true });
    symlinkSync(d, join(d, "a", "b", "loop"), "dir");
    writeFileSync(join(d, "a", "deep.png"), "x");
    const t = Date.now();
    const idx = new FileIndex(d, { isVault: true });
    expect(idx.resolve("deep.png", d)).toBe(join(d, "a", "deep.png"));
    expect(idx.resolve("missing.png", d)).toBeNull();
    expect(Date.now() - t).toBeLessThan(2000);
  });

  it("a note outside a vault searches only shallow subfolders", () => {
    const d = join(dir, "novault");
    mkdirSync(join(d, "images"), { recursive: true });
    mkdirSync(join(d, "a", "b", "c"), { recursive: true });
    writeFileSync(join(d, "images", "pic.png"), "x");
    writeFileSync(join(d, "a", "b", "c", "deep.png"), "x");
    expect(new FileIndex(d, { isVault: false }).resolve("pic.png", d)).toBe(join(d, "images", "pic.png"));
    expect(new FileIndex(d, { isVault: false }).resolve("deep.png", d)).toBeNull();
    expect(new FileIndex(d, { isVault: true }).resolve("deep.png", d)).toBe(join(d, "a", "b", "c", "deep.png"));
  });

  it("an author list is joined and a map is ignored with a warning", () => {
    const w: string[] = [];
    expect(resolveOptions({}, { author: ["Rv", "Ben"] }, w).author).toBe("Rv, Ben");
    expect(resolveOptions({}, { author: { name: "Rv" } }, w).author).toBeUndefined();
    expect(w).toHaveLength(1);
  });

  it("a date that does not exist prints as written", () => {
    expect(formatDate("2026-02-31")).toBe("2026-02-31");
    expect(formatDate("2026-02-28")).toBe("28 February 2026");
  });

  it("warns about a CJK character", async () => {
    expect(uncovered("plain text 漢")).toEqual(["漢"]);
    const p = await prepare(note("Hello 漢字\n"), {}, null);
    expect(p.warnings.some((x) => x.startsWith("no bundled font covers: 漢 (U+6F22)"))).toBe(true);
  });
});
