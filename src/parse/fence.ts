/** Fenced code info strings, shared by the Mermaid prepare step and the generator. */
import type { Code } from "mdast";

/** Parse a fence info string: ```py title="x"``` or ```{.py filename="x" lang-label="Py"}```. */
export function fenceInfo(lang: string | null | undefined, meta: string | null | undefined): { lang: string; title: string | null; label: string | null } {
  let info = `${lang ?? ""} ${meta ?? ""}`.trim();
  let l = "";
  let title: string | null = null;
  let label: string | null = null;
  const brace = /^\{(.*)\}$/.exec(info);
  if (brace) info = brace[1]!;
  for (const m of info.matchAll(/([\w-]+)=("([^"]*)"|'([^']*)'|(\S+))|\.(\S+)|(\S+)/g)) {
    if (m[1]) {
      const v = m[3] ?? m[4] ?? m[5] ?? "";
      if (m[1] === "title" || m[1] === "filename") title = v;
      if (m[1] === "lang-label") label = v;
    } else if (m[6] && !l) l = m[6];
    else if (m[7] && !l) l = m[7];
  }
  return { lang: l, title, label };
}

/** One test for "this fence is a diagram", shared with the Mermaid prepare step. */
export function isMermaid(c: Code): boolean {
  return fenceInfo(c.lang, c.meta).lang.toLowerCase() === "mermaid";
}
