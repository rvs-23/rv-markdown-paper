/** Runs the Typst CLI with the bundled fonts and vendored packages only. */
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";

import { FONTS_DIR, PACKAGES_DIR } from "./paths.js";
import { str } from "./generate/escape.js";

/** The most of Typst's error output kept, in characters. */
const STDERR_MAX = 64 * 1024;

export type Format = "pdf" | "png" | "svg";

export class OutputError extends Error {}

export function formatOf(output: string): Format {
  const e = extname(output).toLowerCase();
  if (e === ".png") return "png";
  if (e === ".svg") return "svg";
  if (e === ".pdf") return "pdf";
  throw new OutputError(`output must end in .pdf, .png or .svg: ${output}`);
}

/** PNG and SVG write one file per page: `out.png` → `out-1.png`, `out-2.png`, … */
export function outputPattern(output: string, format: Format): string {
  if (format === "pdf") return output;
  const e = extname(output);
  return output.slice(0, -e.length) + "-{p}" + e;
}

export interface CompileResult {
  warnings: string[];
}

export class TypstError extends Error {}

export function typstBinary(): string {
  return process.env.MDPDF_TYPST ?? "typst";
}

/**
 * Arguments every Typst run shares: bundled fonts only, and vendored packages
 * only (a private, empty cache keeps the user's own package cache out of it).
 */
function sharedArgs(root: string): string[] {
  const cache = join(tmpdir(), "mdpdf-empty-package-cache");
  mkdirSync(cache, { recursive: true });
  return [
    "--root", root,
    "--font-path", FONTS_DIR,
    "--ignore-system-fonts",
    "--package-path", PACKAGES_DIR,
    "--package-cache-path", cache,
  ];
}

/** Compile Typst source read from stdin. A fixed creation timestamp keeps output byte-identical. */
export function compile(source: string, root: string, output: string, opts: { ppi?: number } = {}): Promise<CompileResult> {
  const format = formatOf(output);
  const epoch = process.env.SOURCE_DATE_EPOCH ?? "0";
  const args = [
    "compile", "-", outputPattern(output, format), ...sharedArgs(root),
    "--creation-timestamp", epoch,
    "--format", format,
    "--diagnostic-format", "short",
  ];
  if (format === "png") args.push("--ppi", String(opts.ppi ?? 144));
  return new Promise((resolve, reject) => {
    const child = spawn(typstBinary(), args, { stdio: ["pipe", "pipe", "pipe"] });
    let err = "";
    // Keep only the tail: a failing compile can print far more than anyone reads.
    child.stderr.on("data", (d: Buffer) => {
      err += d.toString();
      if (err.length > STDERR_MAX) err = err.slice(-STDERR_MAX);
    });
    child.on("error", (e: NodeJS.ErrnoException) =>
      reject(new TypstError(e.code === "ENOENT" ? "typst not found: install Typst 0.14 or later (https://typst.app)" : e.message)),
    );
    child.on("close", (code) => {
      const lines = err.split("\n").filter(Boolean);
      const warnings = lines.filter((l) => /warning:/.test(l));
      if (code !== 0) reject(new TypstError(lines.join("\n") || `typst exited with ${code}`));
      else resolve({ warnings });
    });
    child.stdin.end(source);
  });
}

/** True when Typst runs `source` (laid out, nothing written) without an error. */
function runs(source: string, root: string): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn(typstBinary(), ["query", "-", "<mdpdf-none>", ...sharedArgs(root)], { stdio: ["pipe", "ignore", "ignore"] });
    child.on("error", () => resolve(true));
    child.on("close", (code) => resolve(code === 0));
    child.stdin.end(source);
  });
}

/**
 * The images, as root paths, that Typst fails to decode. Typst stops the whole
 * build on one bad image, and only its own decoder knows which files it accepts,
 * so each is drawn here first: all in one run, and one at a time only when that
 * run fails. A missing typst counts as no failure; compiling reports it.
 */
export async function undrawable(paths: string[], root: string): Promise<string[]> {
  const draw = (ps: string[]) => runs(ps.map((p) => `#image(read(${str(p)}, encoding: none))`).join("\n"), root);
  if (!paths.length || (await draw(paths))) return [];
  const bad: string[] = [];
  for (const p of paths) if (!(await draw([p]))) bad.push(p);
  return bad;
}

export interface Position {
  kind: string;
  id: number | null;
  page: number;
  /** pt from the page top. */
  y: number;
}

/**
 * Layout positions the template records in debug mode (row starts, cue ends,
 * headings), for tests that check pagination promises.
 */
export function queryPositions(source: string, root: string): Promise<Position[]> {
  const args = ["query", "-", "<mdpdf-pos>", "--field", "value", ...sharedArgs(root), "--input", "mdpdf-debug=1"];
  return new Promise((resolve, reject) => {
    const child = spawn(typstBinary(), args, { stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    child.stdout.on("data", (d: Buffer) => (out += d.toString()));
    // Keep only the tail: a failing compile can print far more than anyone reads.
    child.stderr.on("data", (d: Buffer) => {
      err += d.toString();
      if (err.length > STDERR_MAX) err = err.slice(-STDERR_MAX);
    });
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve(JSON.parse(out) as Position[]) : reject(new TypstError(err))));
    child.stdin.end(source);
  });
}
