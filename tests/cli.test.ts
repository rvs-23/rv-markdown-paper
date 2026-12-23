// The CLI as a user runs it: exit codes, messages and default output location.
import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));
// An absolute URL, because `--import tsx` resolves from the child's cwd, not the repo.
const TSX = pathToFileURL(join(REPO, "node_modules/tsx/dist/esm/index.mjs")).href;
const dir = mkdtempSync(join(tmpdir(), "mdpdf-cli-"));

function run(args: string[], env: Record<string, string> = {}, cwd = REPO) {
  const r = spawnSync("node", ["--import", TSX, join(REPO, "src/cli.ts"), ...args], {
    cwd, encoding: "utf8", env: { ...process.env, ...env },
  });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

const note = join(dir, "note.md");
writeFileSync(note, "# Title\n\nBody.\n");

describe("cli", () => {
  it("--help exits 0", () => expect(run(["--help"]).code).toBe(0));
  it("--typst with an output that isn't .typ exits 2", () => {
    const r = run([note, "--typst", "-o", join(dir, "out.pdf")]);
    expect(r.code).toBe(2);
    expect(r.err).toContain("must end in .typ");
  });
  it("--no-toc turns off a front matter toc", () => {
    const f = join(dir, "toc.md");
    writeFileSync(f, "---\ntoc: true\n---\n# T\n\n## A\n");
    const out = join(dir, "toc.typ");
    expect(run([f, "--typst", "--no-toc", "-o", out]).code).toBe(0);
    expect(readFileSync(out, "utf8")).not.toContain("#toc()");
  });
  it("an output path that is a folder exits 2", () => {
    const out = join(dir, "folder.pdf");
    mkdirSync(out, { recursive: true });
    const r = run([note, "-o", out]);
    expect(r.code).toBe(2);
    expect(r.err).toContain("output is a folder");
  });
  it("an unknown flag exits 2", () => expect(run(["--nope", note]).code).toBe(2));
  it("a missing file exits 2", () => {
    const r = run([join(dir, "absent.md")]);
    expect(r.code).toBe(2);
    expect(r.err).toContain("no such file");
  });
  it("a bad output extension exits 2", () => expect(run([note, "-o", join(dir, "out.txt")]).code).toBe(2));
  it("a missing Typst binary exits 3", () => {
    const r = run([note, "-o", join(dir, "x.pdf"), "--no-mermaid"], { MDPDF_TYPST: "/nope" });
    expect(r.code).toBe(3);
    expect(r.err).toContain("typst");
  });
  it("renders beside the input when run from another folder", () => {
    const other = join(dir, "elsewhere");
    mkdirSync(other);
    const r = run([note, "--no-mermaid"], {}, other);
    expect(r.code).toBe(0);
    expect(existsSync(join(dir, "note.pdf"))).toBe(true);
    expect(existsSync(join(other, "note.pdf"))).toBe(false);
  });
  it("a file that isn't Markdown exits 2 and is left alone", () => {
    for (const name of ["report.pdf", "source.typ"]) {
      const file = join(dir, name);
      writeFileSync(file, "ORIGINAL");
      const r = run(name.endsWith(".typ") ? [file, "--typst"] : [file]);
      expect(r.code).toBe(2);
      expect(r.err).toContain("expected a Markdown file");
      expect(readFileSync(file, "utf8")).toBe("ORIGINAL");
    }
  });
  it("a .markdown file is a note", () => {
    const file = join(dir, "long.markdown");
    writeFileSync(file, "# Title\n");
    expect(run([file, "--typst"]).code).toBe(0);
  });
  it("only the formulas that fail print as code", () => {
    const file = join(dir, "maths.md");
    writeFileSync(file, "Good $x^2$ and\n\n$$\n\\frac{1}{2}\n$$\n\n$$\n\\begin{foo} a \\end{foo}\n$$\n\nInline $\\begin{array} a & b \\end{array}$, then $y_1$.\n");
    const r = run([file]);
    expect(r.code).toBe(0);
    const warnings = r.err.split("mdpdf: warning: ").slice(1);
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toContain("unknown environment: \\foo");
    expect(warnings[1]).toContain("\\begin{array}");
    expect(existsSync(join(dir, "maths.pdf"))).toBe(true);
  });
  it("prints everyday symbols and colours as maths", () => {
    // mitex 0.2.6 named symbols that Typst 0.15 had dropped, so these printed as code.
    const file = join(dir, "symbols.md");
    const formulas = [
      "\\frac{\\partial f}{\\partial x}", "\\langle x, y \\rangle", "A \\cap B", "\\bigcap_i A_i", "a \\oplus b", "a \\otimes b",
      "a \\odot b", "\\hbar", "\\bra{x}", "\\ket{y}", "\\mathscr{L}", "\\textcolor{red}{x}", "\\textcolor[HTML]{FF0000}{x}", "\\left\\lVert x \\right\\rVert",
    ];
    writeFileSync(file, formulas.map((f) => `$${f}$\n`).join("\n"));
    const r = run([file]);
    expect(r.code).toBe(0);
    expect(r.err).not.toContain("warning");
  });
});
