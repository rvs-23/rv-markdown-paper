/** Flag schema and option resolution: explicit CLI flag, then front matter, then default. */
import tokens from "../tokens/tokens.json" with { type: "json" };

/** The two page styles: `default` is a plain Obsidian note; `lesson` is Cornell, with a cue column. */
export type DocType = "default" | "lesson";
export type Paper = "parchment" | "glacier" | "platinum";
export type AccentName = "vermilion" | "prussian" | "graphite";
export type Accent = AccentName | "auto";
export type FontSet = "google" | "atkinson";
export type PageSize = "A4" | "A5";
export type CueSide = "left" | "right";
export type Lang = "en" | "hi" | "kn";

export interface Options {
  type: DocType;
  paperBg: Paper;
  accent: Accent;
  font: FontSet;
  pageSize: PageSize;
  cueSide: CueSide;
  sectionNumbers: boolean;
  author: string | undefined;
  lang: Lang;
}

/** Options after `auto` is resolved to a concrete accent. */
export interface ResolvedOptions extends Omit<Options, "accent"> {
  accent: AccentName;
}

type Spec =
  | { kind: "enum"; key: keyof Options; values: readonly string[]; def: string }
  | { kind: "bool"; key: keyof Options; def: boolean }
  | { kind: "text"; key: keyof Options };

/** Flag name (kebab case, as typed on the CLI and in front matter) to its spec. */
export const FLAGS: Record<string, Spec> = {
  type: { kind: "enum", key: "type", values: ["default", "lesson"], def: "default" },
  "paper-bg": { kind: "enum", key: "paperBg", values: ["parchment", "glacier", "platinum"], def: "parchment" },
  accent: { kind: "enum", key: "accent", values: ["auto", "vermilion", "prussian", "graphite"], def: "auto" },
  font: { kind: "enum", key: "font", values: ["google", "atkinson"], def: "google" },
  "page-size": { kind: "enum", key: "pageSize", values: ["A4", "A5"], def: "A4" },
  "cue-side": { kind: "enum", key: "cueSide", values: ["left", "right"], def: "left" },
  "section-numbers": { kind: "bool", key: "sectionNumbers", def: false },
  author: { kind: "text", key: "author" },
  lang: { kind: "enum", key: "lang", values: ["en", "hi", "kn"], def: "en" },
};

const PAIR = tokens.accentPair as Record<Paper, AccentName>;

/** Other names a value can be given by. */
const ALIASES: Record<string, Record<string, string>> = { type: { cornell: "lesson", note: "default" } };
const alias = (flag: string, v: string): string => ALIASES[flag]?.[v] ?? v;

export class OptionError extends Error {}

/** A raw layer: flag name → value as given (string from the CLI, any YAML scalar from front matter). */
export type Layer = Record<string, unknown>;

const scalar = (v: unknown): v is string | number | boolean => ["string", "number", "boolean"].includes(typeof v);

/** `warn` is set only for front matter, where a stray list or map is skipped instead of failing the run. */
function coerce(spec: Spec, raw: unknown, name: string, flag: string, warn?: string[]): unknown {
  if (spec.kind === "text") {
    if (typeof raw === "string" || typeof raw === "number") return String(raw).trim() || undefined;
    if (warn) {
      // Obsidian writes multi-value properties as lists.
      if (Array.isArray(raw) && raw.length && raw.every(scalar)) return raw.map((x) => String(x).trim()).filter(Boolean).join(", ") || undefined;
      warn.push(`${name}: expected text, ignored`);
      return undefined;
    }
    throw new OptionError(`${name}: expected text, got ${JSON.stringify(raw)}`);
  }
  if (spec.kind === "bool") {
    if (typeof raw === "boolean") return raw;
    const s = String(raw).toLowerCase();
    if (["true", "on", "yes", "1", ""].includes(s)) return true;
    if (["false", "off", "no", "0"].includes(s)) return false;
    throw new OptionError(`${name}: expected on or off, got ${JSON.stringify(raw)}`);
  }
  const s = String(raw);
  // A4/A5 are case-insensitive; every other value is lower case.
  const v = spec.key === "pageSize" ? s.toUpperCase() : alias(flag, s.toLowerCase());
  if (spec.values.includes(v)) return v;
  throw new OptionError(`${name}: expected ${spec.values.join(", ")}, got ${JSON.stringify(raw)}`);
}

/**
 * Merge layers per flag. Front matter `type:` is lenient because Obsidian notes use
 * it for their own purposes; any other bad value is an error naming its layer.
 */
export function resolveOptions(cli: Layer, frontMatter: Layer, warnings?: string[]): ResolvedOptions {
  const out: Record<string, unknown> = {};
  for (const [flag, spec] of Object.entries(FLAGS)) {
    let value: unknown = spec.kind === "text" ? undefined : spec.def;
    let fm = frontMatter[flag];
    // YAML reads an empty `section-numbers:` as null; for a switch, empty means on.
    if (fm === null && spec.kind === "bool") fm = "";
    if (fm !== undefined && fm !== null) {
      if (flag === "type") {
        const t = alias(flag, String(fm).toLowerCase());
        if ((spec as { values: readonly string[] }).values.includes(t)) value = t;
      } else {
        value = coerce(spec, fm, `front matter ${flag}`, flag, warnings ?? []);
      }
    }
    const c = cli[flag];
    if (c !== undefined) value = coerce(spec, c, `--${flag}`, flag);
    out[spec.key] = value;
  }
  const o = out as unknown as Options;
  return { ...o, accent: o.accent === "auto" ? PAIR[o.paperBg] : o.accent };
}
