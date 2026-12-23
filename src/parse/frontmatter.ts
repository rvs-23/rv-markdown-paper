/** Splits YAML front matter from the Markdown body. */
import { parse as parseYaml } from "yaml";

export interface FrontMatter {
  data: Record<string, unknown>;
  body: string;
}

/** Invalid YAML throws, unless `onInvalid` takes the reason; then the data is empty. */
export function splitFrontMatter(source: string, onInvalid?: (reason: string) => void): FrontMatter {
  const text = source.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const m = /^---[ \t]*\n(?:([\s\S]*?)\n)?(?:---|\.\.\.)[ \t]*(?:\n|$)/.exec(text);
  if (!m) return { data: {}, body: text };
  let data: unknown;
  try {
    data = parseYaml(m[1] ?? "") ?? {};
  } catch (e) {
    const reason = `front matter is not valid YAML: ${(e as Error).message}`;
    if (!onInvalid) throw new Error(reason);
    onInvalid(reason);
  }
  if (typeof data !== "object" || Array.isArray(data)) data = {};
  return { data: data as Record<string, unknown>, body: text.slice(m[0].length) };
}
