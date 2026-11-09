/**
 * Checks LaTeX against the commands the vendored mitex package knows. An unknown
 * command makes mitex fail the whole compile, so the generator prints such maths
 * as code with a warning instead.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SPEC = fileURLToPath(new URL("../../typst/packages/preview/mitex/0.2.6/specs/latex/standard.typ", import.meta.url));
// Handled by mitex's parser itself rather than its command table.
const BUILT_IN = ["left", "right", "middle", "begin", "end", "frac", "sqrt", "text"];

let known: Set<string> | null = null;

function commands(): Set<string> {
  if (!known) {
    const names = [...readFileSync(SPEC, "utf8").matchAll(/^\s+"?([A-Za-z]+)"?\s*:/gm)].map((m) => m[1]!);
    known = new Set([...names, ...BUILT_IN]);
  }
  return known;
}

/** Commands in `tex` that mitex can't convert. */
export function unknownCommands(tex: string): string[] {
  const set = commands();
  const out = new Set<string>();
  for (const m of tex.matchAll(/\\([A-Za-z]+)/g)) if (!set.has(m[1]!)) out.add(m[1]!);
  return [...out];
}
