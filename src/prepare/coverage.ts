/** Finds characters that none of the bundled fonts can draw. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

let ranges: [number, number][] | null = null;

/** Loaded on first use so runs that never call `uncovered` skip the read. */
function load(): [number, number][] {
  ranges ??= JSON.parse(readFileSync(fileURLToPath(new URL("../../fonts/coverage.json", import.meta.url)), "utf8"));
  return ranges!;
}

function covered(cp: number, r: [number, number][]): boolean {
  let lo = 0;
  let hi = r.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [a, b] = r[mid]!;
    if (cp < a) hi = mid - 1;
    else if (cp > b) lo = mid + 1;
    else return true;
  }
  return false;
}

/**
 * Distinct characters in `text` that no bundled font covers, in order of first
 * appearance. Whitespace, control and format characters, and combining marks are
 * skipped: they draw nothing, or attach to a base character that is checked itself.
 */
export function uncovered(text: string): string[] {
  const r = load();
  const out = new Set<string>();
  for (const ch of text.match(/[^\x00-\x7f]/gu) ?? []) {
    if (/[\s\p{Cc}\p{Cf}\p{M}]/u.test(ch)) continue;
    if (!covered(ch.codePointAt(0)!, r)) out.add(ch);
  }
  return [...out];
}
