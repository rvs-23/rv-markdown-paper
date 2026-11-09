/** Runs the Typst CLI with the bundled fonts and vendored packages only. */
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";

import { FONTS_DIR, PACKAGES_DIR } from "./paths.js";

export { FONTS_DIR, PACKAGES_DIR };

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
    child.stderr.on("data", (d: Buffer) => (err += d.toString()));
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
    child.stderr.on("data", (d: Buffer) => (err += d.toString()));
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve(JSON.parse(out) as Position[]) : reject(new TypstError(err))));
    child.stdin.end(source);
  });
}
