/**
 * mdast → Typst markup. Every construct becomes a call to a template function in
 * typst/packages/local/mdpdf/0.1.0/lib.typ; this module decides structure (figures, lesson rows,
 * numbering), the template decides looks.
 */
import type {
  Root, RootContent, PhrasingContent, Heading, List, ListItem, Table, Code, FootnoteDefinition, Paragraph, Image,
} from "mdast";
import { parseMarkdown, type CalloutNode, type EmbedNode } from "../parse/markdown.js";
import type { ResolvedOptions } from "../options.js";
import { bodyWidthMm, labelFor, resolveTheme, textWidthMm, toTypst, type Tokens } from "../theme.js";
import { escapeMarkup, str } from "./escape.js";
import { wrapCode } from "./code-wrap.js";
import { latexProblem, unknownCommands } from "./latex.js";
import { fenceInfo } from "../parse/fence.js";
import type { EmbedData, ImageData, MermaidData } from "../prepare/data.js";

export interface DocMeta {
  title: PhrasingContent[] | null;
  /** True when the title is a `#` heading, which links can point at; false from front matter. */
  titleIsHeading?: boolean;
  subtitle: string | undefined;
  date: string | undefined;
  locator: string | undefined;
  series: string | undefined;
  /** Header logo: its path from the vault root, or its bytes in base64 when it is outside; and its format. */
  logo?: { path?: string; data?: string; format: string };
  /** Formulas mitex failed the compile on, with the reason: they print as code. */
  badMath?: Map<string, string>;
}

interface Ctx {
  o: ResolvedOptions;
  badMath: Map<string, string>;
  formulas: Set<string>;
  /** The label of each heading in the note being set, by its link name (`my-heading`). */
  anchors: Map<string, string>;
  anchorCount: number;
  /** The labels something links to; the others are left out of the source. */
  jumps: Set<string>;
  tokens: Tokens;
  fig: number;
  code: number;
  footnotes: Map<string, FootnoteDefinition>;
  /** Width available to the block being generated, for code wrapping. */
  widthMm: number;
  /** Orientation of the page being generated. */
  orient: ResolvedOptions["orientation"];
  listDepth: number;
  calloutDepth: number;
  embedDepth: number;
  section: number;
  /** Cue column width, for code inside cues and answers. */
  cueMm: number;
  /** Inside a cue or an answer, where lists line up with the column's edge. */
  inCue: boolean;
  /** Footnotes already emitted (referenced again by label) and ones being expanded (loop guard). */
  noted: Set<string>;
  /** Label prefix for footnotes; each embedded note gets its own so labels never collide. */
  fnScope: string;
  embeds: number;
  expanding: Set<string>;
  warnings: string[];
  /** Inside a table cell, inline code may break after `.`, `_` and `/`. */
  inTable: boolean;
  /**
   * Set while a table header renders: the header repeats on every page and in every
   * card, so a footnote first cited there is defined once, out of sight, and the
   * header only points at it.
   */
  headerNotes: string[] | null;
  row: number;
  /** Tables generated so far, to name one in a warning. */
  tables: number;
  /** Numbered display equations so far: every display equation takes the next number. */
  eq: number;
  /** Cross-reference ids already placed; a repeated id is ignored with a warning. */
  ids: Set<string>;
  /** Quotes, margin notes, summary bands, step bodies and footnotes around the current block. */
  containerDepth: number;
  /** Section numbers for a lesson's `##` rows, assigned in reading order. */
  sectionNums: Map<Heading, string> | null;
  /** Every `{#fig:…}` / `{#eq:…}` id in the note, so a `[@…]` without one can warn. */
  knownIds: Set<string>;
}

const MM_PER_PT = 25.4 / 72;

/** Functions lib.typ's make() returns; the generated document binds each by name. */
export const TEMPLATE_FUNCS = [
  "mdpdf", "title-block", "sec-heading", "step-body", "bullet-list", "num-list", "task-list", "icode", "imath",
  "marked", "struck", "tag", "url-text", "link-note", "note", "inline-image", "missing-ref", "file-ref", "callout",
  "code-block", "md-table", "cell-data", "figure-image", "figure-diagram", "display-math", "quote-block", "hrule",
  "note-embed", "margin-note", "lesson-row", "lesson-qa", "summary-row", "note-again", "note-sep", "lead-in", "signature",
  "ref-target", "xref", "anchor", "jump", "orient", "kbd", "uline", "toc", "cover-page",
];

export function generate(tree: Root, o: ResolvedOptions, tokens: Tokens, meta: DocMeta, warnings: string[] = [], formulas = new Set<string>()): string {
  const page = tokens.page[o.pageSize];
  const ctx: Ctx = {
    o, badMath: meta.badMath ?? new Map(), formulas, anchors: new Map(), anchorCount: 0, jumps: new Set(), tokens, fig: 0, code: 0, footnotes: new Map(), listDepth: 0, calloutDepth: 0, embedDepth: 0, section: 0,
    widthMm: bodyWidthMm(tokens, o, o.orientation), orient: o.orientation,
    cueMm: page.cue, inCue: false, noted: new Set(), fnScope: "mdpdf-fn", embeds: 0, expanding: new Set(), warnings, inTable: false, headerNotes: null, row: 0, tables: 0, eq: 0, ids: new Set(), containerDepth: 0, sectionNums: null, knownIds: collectIds(tree),
  };
  collectFootnotes(tree, ctx);
  const titleAnchor = meta.title && meta.titleIsHeading ? `#anchor(${str(anchorFor(inlinePlain(meta.title), ctx))})` : "";
  collectAnchors(tree, ctx);

  const theme = resolveTheme(tokens, o);
  const head = [
    `#import "@local/mdpdf:0.1.0": make`,
    `#let theme = ${toTypst(theme)}`,
    `#let chrome = (locator: ${optContent(meta.locator)}, series: ${optContent(meta.series)}, author: ${o.author ? str(o.author) : "none"}, watermark: ${o.watermark ? str(o.watermark) : "none"}, logo: ${meta.logo?.path ? `read(${str(meta.logo.path)}, encoding: none)` : meta.logo ? str(meta.logo.data!) : "none"}, logo-format: ${meta.logo ? str(meta.logo.format) : "none"}, cover: ${o.cover && meta.title ? "true" : "false"})`,
    `#let (${TEMPLATE_FUNCS.join(", ")}) = make(theme, chrome: chrome)`,
    `#show: mdpdf`,
    "",
  ];
  const titleArgs = meta.title ? `[${titleAnchor}${inline(meta.title, ctx)}], subtitle: ${optContent(meta.subtitle)}, date: ${optContent(meta.date)}` : null;
  let title = "";
  if (titleArgs && o.cover) title = `#cover-page(${titleArgs}, author: ${o.author ? str(o.author) : "none"}, watermark: ${o.watermark ? str(o.watermark) : "none"})\n`;
  else if (titleArgs) title = `#title-block(${titleArgs})\n`;
  else if (o.cover) warnings.push("cover: true needs a title (a leading # heading or front matter title)");
  if (o.toc) title += "#toc()\n";
  const blocks = tree.children.filter((n) => n.type !== "footnoteDefinition" && n.type !== "definition");
  const body = o.type === "lesson" ? lessonBody(blocks, ctx) : blocksOut(blocks, ctx);
  // A link can come before its heading, so unused anchors go once everything is set.
  const linked = (title + "\n" + body + "\n").replace(/#anchor\("([^"]+)"\)/g, (a, label: string) => (ctx.jumps.has(label) ? a : ""));
  return head.join("\n") + linked;
}

function optContent(s: string | undefined): string {
  return s ? `[${escapeMarkup(keepUnits(s))}]` : "none";
}

// A number and its unit stay on one line: "10 GB", "5 ms", "40 mm", "₹4.9 Cr", "₹52 L".
const UNIT_SPACE = /(\d) (?=(?:[kKMGTP]i?B|B|[kMG]?Hz|ms|µs|ns|s|min|h|mm|cm|km|m|kg|g|pt|px|%|°C|°F|Cr|L|K|lakh|crore)(?![\p{L}\p{N}]))/gu;

function keepUnits(s: string): string {
  return s.replace(UNIT_SPACE, "$1\u00A0");
}

function collectFootnotes(node: Root | RootContent, ctx: Ctx): void {
  if (node.type === "footnoteDefinition") ctx.footnotes.set(node.identifier, node);
  if ("children" in node) for (const k of node.children as RootContent[]) collectFootnotes(k, ctx);
}

/** A spacing token in mm as it prints: A5 scales spacing down, as the theme does. */
const space = (ctx: Ctx, mm: number): number => mm * (ctx.o.pageSize === "A5" ? ctx.tokens.page.a5SpaceScale : 1);

/** Run `fn` with a different available width, restoring it afterwards. */
function withWidth<T>(ctx: Ctx, mm: number, fn: () => T): T {
  const saved = ctx.widthMm;
  ctx.widthMm = mm;
  try {
    return fn();
  } finally {
    ctx.widthMm = saved;
  }
}

/** The blocks of a cue or an answer, at the cue column's width. */
function cueOut(nodes: RootContent[], ctx: Ctx): string {
  const saved = ctx.inCue;
  ctx.inCue = true;
  try {
    return withWidth(ctx, ctx.cueMm, () => blocksOut(nodes, ctx));
  } finally {
    ctx.inCue = saved;
  }
}

function blocksOut(nodes: RootContent[], ctx: Ctx): string {
  const out: string[] = [];
  // A `---` right before a heading travels with it (see sec-heading).
  let rule = false;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    if (n.type === "thematicBreak" && nodes[i + 1]?.type === "heading") {
      rule = true;
      continue;
    }
    // A heading (with an intro line) right before a table travels with the table,
    // so it moves too if the table goes to a landscape page.
    const intro = n.type === "heading" && nodes[i + 1] && introducesTable(nodes[i + 1]!, nodes[i + 2], ctx) ? 1 : 0;
    if (n.type === "heading" && !(ctx.o.type === "default" && n.depth === 3 && stepNumber(n)) && nodes[i + 1 + intro]?.type === "table" && !nested(ctx)) {
      let pre = heading(n, ctx, rule);
      rule = false;
      if (intro) {
        const p = paragraph(nodes[i + 1] as Paragraph, ctx);
        pre += `\n\n${p.startsWith("#lead-in[") ? p : `#lead-in[${p}]`}`;
      }
      const tbl = table(nodes[i + 1 + intro] as Table, ctx);
      // Reopen the call's closing bracket. Not `replace`: it would read `$'` in the text as a pattern.
      out.push(`${tbl.slice(0, -1)}, pre: [\n${pre}\n])`);
      i += 1 + intro;
      continue;
    }
    if (n.type === "heading") {
      out.push(heading(n, ctx, rule));
      rule = false;
      // Default layout: content under a numbered `### 4. Step` hangs at the numeral
      // column, up to the next heading or orientation run. A page break inside it is
      // ignored, as in other containers.
      if (ctx.o.type === "default" && n.depth === 3 && stepNumber(n)) {
        const stops = (m: RootContent) =>
          (m.type === "heading" && m.depth <= 3) || isDirective(m, "landscape") || isDirective(m, "portrait");
        let j = i + 1;
        while (j < nodes.length && !stops(nodes[j]!)) j++;
        // A `---` closing the step belongs to the next heading, which carries it.
        const end = j < nodes.length && j - 1 > i && nodes[j - 1]!.type === "thematicBreak" ? j - 1 : j;
        const inner = inContainer(ctx, () => withWidth(ctx, ctx.widthMm - space(ctx, ctx.tokens.space.numeralColumn), () => blocksOut(nodes.slice(i + 1, end), ctx)));
        if (inner) out.push(`#step-body[\n${inner}\n]`);
        i = end - 1;
      }
      continue;
    }
    // A short text paragraph straight before a table introduces it, and stays with it.
    if (introducesTable(n, nodes[i + 1], ctx)) {
      const p = paragraph(n as Paragraph, ctx);
      out.push(p.startsWith("#lead-in[") ? p : `#lead-in[${p}]`);
      continue;
    }
    out.push(block(n, ctx));
  }
  return out.filter(Boolean).join("\n\n");
}

/** A paragraph of plain text, up to 300 characters, followed by a table. */
function introducesTable(n: RootContent, next: RootContent | undefined, ctx: Ctx): boolean {
  if (n.type !== "paragraph" || next?.type !== "table" || nested(ctx) || isPageBreak(n)) return false;
  if (n.children.some((c) => c.type === "image" || c.type === "embed" || c.type === "html")) return false;
  return inlinePlain(n.children).trim().length <= 300;
}

/**
 * True inside anything Typst treats as a container (callout, list, embed, quote,
 * margin note, summary band, step body, footnote), where a page break or a page of another
 * orientation is not allowed.
 */
function nested(ctx: Ctx): boolean {
  return ctx.calloutDepth > 0 || ctx.embedDepth > 0 || ctx.listDepth > 0 || ctx.containerDepth > 0;
}

/** Runs `fn` as the contents of a container: page breaks inside it are dropped. */
function inContainer<T>(ctx: Ctx, fn: () => T): T {
  ctx.containerDepth++;
  try {
    return fn();
  } finally {
    ctx.containerDepth--;
  }
}

function block(n: RootContent, ctx: Ctx): string {
  switch (n.type) {
    case "paragraph": return paragraph(n, ctx);
    case "heading": return heading(n, ctx);
    case "list": return list(n, ctx);
    case "code": return code(n, ctx);
    case "math": return mathOut(n.value, true, ctx, ((n.data ?? {}) as { id?: string }).id);
    case "table": return table(n, ctx);
    case "blockquote": return `#quote-block[\n${inContainer(ctx, () => withWidth(ctx, ctx.widthMm - space(ctx, ctx.tokens.component.quote.inset), () => blocksOut(n.children, ctx)))}\n]`;
    case "callout": return callout(n, ctx);
    case "thematicBreak": return `#hrule()`;
    case "containerDirective": return directive(n as never, ctx);
    case "html":
      if (isPageBreak(n)) return nested(ctx) ? "" : `#pagebreak(weak: true)`;
      // Comments and closing tags drop quietly, as inline HTML does.
      if (n.value.trim() && !/^<\/|^<!--/.test(n.value.trim())) ctx.warnings.push(`HTML block dropped: ${n.value.trim().split("\n")[0]!.slice(0, 60)}`);
      return "";
    case "embed": return embed(n, ctx);
    case "footnoteDefinition":
    case "definition":
    case "yaml":
      return "";
    default:
      if ("children" in n) return blocksOut((n as { children: RootContent[] }).children, ctx);
      if ("value" in n) return escapeMarkup(String((n as { value: unknown }).value));
      return "";
  }
}

/** `\newpage` alone in a paragraph, or an HTML page-break div. */
function isPageBreak(n: RootContent): boolean {
  if (n.type === "paragraph") return inlinePlain(n.children).trim() === "\\newpage";
  return n.type === "html" && /page-break-(?:after|before)\s*:\s*always/i.test(n.value);
}

/** Width in mm of the body column on a page of the given orientation. */
function widthFor(ctx: Ctx, orient: "portrait" | "landscape"): number {
  return bodyWidthMm(ctx.tokens, ctx.o, orient);
}

/**
 * A `:::landscape` or `:::portrait` run: it starts a page in that orientation and
 * the page after it returns to the document's. Inside a container it prints in place.
 *
 * Args:
 *   d: The orientation directive.
 *   render: Generates the run's children (blocksOut, or lessonBody in a lesson).
 */
function orientOut(d: Directive, ctx: Ctx, render: (nodes: RootContent[]) => string): string {
  if (nested(ctx)) return render(d.children);
  const name = d.name.toLowerCase() as "landscape" | "portrait";
  const outer = ctx.orient;
  ctx.orient = name;
  const inner = withWidth(ctx, widthFor(ctx, name), () => render(d.children));
  ctx.orient = outer;
  return `#orient(${str(name)})[\n${inner}\n]`;
}

/** A paragraph holding only an image (or an image embed) becomes a numbered figure. */
function paragraph(p: Paragraph, ctx: Ctx): string {
  if (isPageBreak(p)) return nested(ctx) ? "" : `#pagebreak(weak: true)`;
  const kids = p.children.filter((k) => !(k.type === "text" && k.value.trim() === "") && k.type !== "break");
  if (kids.length === 1) {
    const k = kids[0]!;
    if (k.type === "image") return figureImage(k, ctx);
    if (k.type === "embed") return embed(k, ctx);
  }
  const text = inline(p.children, ctx);
  return leadsIn(p, kids) && !nested(ctx) ? `#lead-in[${text}]` : text;
}

/**
 * A paragraph that introduces what follows: a bold-only label (`**hogu**`) or a
 * short line ending in a colon. It stays on the page with the next block.
 */
function leadsIn(p: Paragraph, kids: PhrasingContent[]): boolean {
  if (kids.length === 1 && kids[0]!.type === "strong") return true;
  const plain = inlinePlain(p.children).trim();
  return plain.endsWith(":") && plain.length <= 300;
}

/** The arguments that hand an image file to the template: its bytes, and its format when it is SVG. */
const imageOut = (path: string, svg?: boolean): string => `read(${str(path)}, encoding: none)${svg ? ', format: "svg"' : ""}`;

function figureImage(img: Image, ctx: Ctx): string {
  const d = (img.data ?? {}) as ImageData;
  if (!d.path) return `#missing-ref(${str(img.url)})`;
  const n = ++ctx.fig;
  const caption = img.alt ? `[${captionOut(img.alt, ctx)}]` : "none";
  return `${refTarget(d.id, "fig", n, ctx)}#figure-image(${n}, ${imageOut(d.path, d.svg)}, width-px: ${d.width ?? d.naturalPx ?? "none"}, caption: ${caption})`;
}

/** An invisible target `[@id]` resolves to, placed where the figure or equation is. */
function refTarget(id: string | undefined, kind: "fig" | "eq", n: number, ctx: Ctx): string {
  if (!id) return "";
  if (ctx.ids.has(id)) {
    ctx.warnings.push(`cross-reference id ${id} is used twice: the second is ignored`);
    return "";
  }
  ctx.ids.add(id);
  return `#ref-target(${str(id)}, ${str(kind)}, ${n})`;
}

/** The `4` of a `### 4. Step` heading, or null. Pure: safe to call before rendering. */
function stepNumber(h: Heading): string | null {
  const first = h.children[0];
  return first?.type === "text" ? (/^(\d+)\.\s+/.exec(first.value)?.[1] ?? null) : null;
}

/** A heading's inline content without its leading `4. ` step number. */
function withoutStep(h: Heading): PhrasingContent[] {
  const first = h.children[0];
  return stepNumber(h) && first?.type === "text"
    ? [{ ...first, value: first.value.replace(/^\d+\.\s+/, "") }, ...h.children.slice(1)]
    : h.children;
}

/** A heading's step number and its rendered text without it. Renders once: inline output has side effects (footnotes). */
function headingParts(h: Heading, ctx: Ctx): { num: string | null; body: string } {
  const anchor = (h.data as { anchor?: string } | undefined)?.anchor;
  return { num: stepNumber(h), body: (anchor ? `#anchor(${str(anchor)})` : "") + inline(withoutStep(h), ctx) };
}

/** A heading's text for the contents list and running head: no footnotes or link notes. */
function plainHead(h: Heading, ctx: Ctx, keepStep = true): string {
  return inline(withoutNotes(keepStep ? h.children : withoutStep(h)), ctx);
}

function heading(h: Heading, ctx: Ctx, rule = false): string {
  const { num, body } = headingParts(h, ctx);
  // `#` after the title, and levels past 6, fold into the nearest real level. In a
  // lesson, `##` and `###` belong to the cue column; one met here sits inside a
  // callout, list or embed, so it sets as a body heading instead.
  const level = Math.min(Math.max(h.depth, ctx.o.type === "lesson" ? 4 : 2), 6);
  let numeral = num;
  // Only top-level sections count; a `##` inside an embed or callout is not one.
  if (level === 2 && !nested(ctx)) {
    ctx.section++;
    if (ctx.o.sectionNumbers && !numeral) numeral = String(ctx.section);
  }
  const toc = level <= 3 && !nested(ctx) ? `, toc: [${plainHead(h, ctx)}]` : "";
  return `#sec-heading(${level}, num: ${numeral ? str(numeral) : "none"}, keep: ${nested(ctx) ? "false" : "true"}${rule ? ", rule: true" : ""}${toc})[${body}]`;
}

function list(l: List, ctx: Ctx): string {
  const depth = ctx.listDepth;
  ctx.listDepth++;
  // Any task item makes a task list; plain items in it keep a bullet.
  const tasks = l.children.some((it) => typeof it.checked === "boolean");
  const { space: gaps, component, page } = ctx.tokens;
  // The box scales with the type beside it, not with the spacing.
  const box = component.task.box * (ctx.o.pageSize === "A5" ? page.a5TypeScale : 1);
  const column = tasks ? box + space(ctx, component.task.gap) : space(ctx, l.ordered ? gaps.numeralColumn : gaps.bulletColumn);
  const items = l.children.map((it) => listItem(it, column, ctx));
  ctx.listDepth--;
  const cue = ctx.inCue ? "cue: true, " : "";
  if (tasks) {
    const arr = l.children.map((it, i) => `(done: ${typeof it.checked === "boolean" ? String(it.checked) : "none"}, body: [${items[i]}])`);
    return `#task-list(depth: ${depth}, ${cue}(${arr.join(", ")},))`;
  }
  const arr = items.map((x) => `[${x}]`).join(", ");
  if (l.ordered) return `#num-list(depth: ${depth}, start: ${l.start ?? 1}, ${cue}(${arr},))`;
  return `#bullet-list(depth: ${depth}, ${cue}(${arr},))`;
}

/** `column` is the width, in mm, of the marker beside the item. */
function listItem(it: ListItem, column: number, ctx: Ctx): string {
  return withWidth(ctx, ctx.widthMm - column, () =>
    // paragraph() makes an image alone in its paragraph a figure, as it is elsewhere.
    it.children.map((c) => (isPageBreak(c) ? "" : c.type === "paragraph" ? paragraph(c, ctx) : block(c, ctx))).join("\n\n"));
}

const LANG_LABEL: Record<string, string> = {
  py: "PYTHON", python: "PYTHON", pyspark: "PYSPARK", js: "JAVASCRIPT", ts: "TYPESCRIPT", sh: "SHELL", bash: "BASH",
  zsh: "ZSH", conf: "CONF", yml: "YAML", md: "MARKDOWN", rs: "RUST", rb: "RUBY",
};

/** LaTeX mitex can't convert prints as code, with a warning, instead of failing the build. */
function mathOut(source: string, display: boolean, ctx: Ctx, id?: string): string {
  // mitex gives `Vmatrix` a bracket Typst refuses, so it is set as a matrix between double bars.
  const tex = source.replaceAll("\\begin{Vmatrix}", "\\left\\lVert\\begin{matrix}").replaceAll("\\end{Vmatrix}", "\\end{matrix}\\right\\rVert");
  const bad = unknownCommands(tex);
  const problem = bad.length ? `unsupported LaTeX ${bad.map((b) => "\\" + b).join(", ")}` : (latexProblem(tex) ?? ctx.badMath.get(tex));
  if (!problem) ctx.formulas.add(tex);
  if (!problem) return display ? `${refTarget(id, "eq", ++ctx.eq, ctx)}#display-math(${str(tex)})` : `#imath(${str(tex)})`;
  const what = bad.length ? problem : `LaTeX error (${problem}) in ${display ? "$$" : "$"}${source}${display ? "$$" : "$"}`;
  ctx.warnings.push(`${what}: printed as code${id ? `; references to ${id} print as written` : ""}`);
  const src = display ? `$$${source}$$` : `$${source}$`;
  return display ? code({ type: "code", lang: "latex", meta: null, value: src }, ctx) : `#icode(${str(src)})`;
}

function code(c: Code, ctx: Ctx): string {
  const info = fenceInfo(c.lang, c.meta);
  if (info.lang.toLowerCase() === "mermaid") return mermaid(c, ctx);
  const t = ctx.tokens;
  const size = t.type.code.size * (ctx.o.pageSize === "A5" ? t.page.a5TypeScale : 1);
  const adv = (t.fonts.monoAdvanceEm as Record<string, number>)[t.fonts[ctx.o.font].mono]!;
  const inset = space(ctx, t.component.code.panelInset[1]!);
  const cols = Math.floor((ctx.widthMm - 2 * inset) / (size * adv * MM_PER_PT));
  const w = wrapCode(c.value, cols, t.component.code.hangCh);
  const label = info.label ? info.label.toUpperCase() : info.lang ? (LANG_LABEL[info.lang] ?? info.lang.toUpperCase()) : null;
  const id = ++ctx.code;
  const cont = w.cont.map(([n, col]) => `(${n}, ${col})`).join(", ");
  return `#code-block(${id}, ${str(w.lines.join("\n"))}, lang: ${info.lang ? str(info.lang) : "none"}, label: ${label ? str(label) : "none"}, title: ${info.title ? str(info.title) : "none"}, cont: (${cont}${w.cont.length === 1 ? "," : ""}))`;
}

function mermaid(c: Code, ctx: Ctx): string {
  const d = (c.data ?? {}) as MermaidData;
  // The source as written, title header included.
  if (!d.svg) return code({ ...c, value: c.value, lang: "text", meta: 'lang-label="MERMAID"', data: undefined }, ctx);
  const n = ++ctx.fig;
  const caption = d.title ? `[${captionOut(d.title, ctx)}]` : "none";
  if (d.pdf) return `#figure-diagram(${n}, ${str(d.pdf)}, caption: ${caption}, format: "pdf")`;
  return `#figure-diagram(${n}, ${str(d.svg)}, caption: ${caption})`;
}

// Mirrors the design's rule: a value cell that is all figures sets in the mono face.
// Currency signs, brackets and amount units (₹8.5 L, $2 M, 4 Cr) count as figures,
// so one annotated cell doesn't switch its column back to the text face.
const DATA_CELL = /^(?=.*\d)(?:[\d\s:·.,%×x+\-−–₹$€£()/~≈]|(?<![A-Za-z])(?:L|K|k|M|B|Cr|Mn|Bn|lakh|crore)(?![A-Za-z]))+$/;

/**
 * GFM tables: the header row sets the column count (extra cells are dropped, as
 * GFM does). For each column it passes the longest words and the longest cell,
 * which md-table measures in the real fonts; the character-count estimates here
 * serve only as a fallback and for the too-wide warning.
 */
function table(tb: Table, ctx: Ctx): string {
  const t = ctx.tokens;
  const T = t.component.table;
  const ts = ctx.o.pageSize === "A5" ? t.page.a5TypeScale : 1;
  const cols = Math.max(tb.children[0]?.children.length ?? 1, 1);
  const align = (tb.align ?? []).slice(0, cols).map((a) => (a === "right" ? "right" : a === "center" ? "center" : "left"));
  while (align.length < cols) align.push("left");
  const mins = new Array<number>(cols).fill(0);
  const maxs = new Array<number>(cols).fill(0);
  // Each column's longest words by face, which md-table measures in the real fonts.
  const longest = Array.from({ length: cols }, () => new Map<string, string>());
  // And each column's longest body cell by face: its one-line width shares out spare room.
  const widest = Array.from({ length: cols }, () => new Map<string, string>());
  const keepCell = (x: number, kind: string, t: string) => {
    const m = widest[x]!;
    if (t.length > (m.get(kind)?.length ?? 0)) m.set(kind, t);
  };
  const keep = (x: number, kind: string, w: string) => {
    const m = longest[x]!;
    if (w.length > (m.get(kind)?.length ?? 0)) m.set(kind, w);
  };
  const label = t.type.label.size * ts * (T.labelCharEm + t.type.label.tracking);
  const textEm = t.type.tableText.size * ts * T.textCharEm;
  const monoEm = t.type.tableData.size * ts * T.monoCharEm;
  // Measure every cell from its plain text first, so a table too wide to print is
  // known before any cell renders (rendering numbers footnotes).
  const dataCell = tb.children.map((r, y) => r.children.slice(0, cols).map((cell, x) => {
    // HTML (a `<br>`) separates words; it isn't text of its own.
    const plain = inlinePlain(cell.children.map((c) => (c.type === "html" ? ({ type: "text", value: " " } as PhrasingContent) : c))).trim();
    const data = y > 0 && x > 0 && plain !== "" && DATA_CELL.test(plain);
    const per = y === 0 ? label : data || cell.children.every((c) => c.type === "inlineCode") ? monoEm : textEm;
    // Labels and text break at spaces, code also at . _ /. A long label counted as
    // one word would squeeze the other columns below their own longest words.
    // Typst also breaks after a dash or slash, so `Sarjapur–Chikkathirupathi` is two words.
    const words = plain.split(data || y === 0 ? /\s+/ : /[\s]+|(?<=[._/–—-])/);
    mins[x] = Math.max(mins[x]!, ...words.map((w) => w.length * per));
    const kind = y === 0 ? "l" : per === monoEm ? "m" : "t";
    for (const w of words) keep(x, kind, w);
    if (y > 0 && plain) keepCell(x, kind, plain);
    maxs[x] = Math.max(maxs[x]!, plain.length * per);
    return data;
  }));
  // Mirrors md-table's fit: a table whose longest words can't sit side by side even
  // at the floor size prints as one card per row instead.
  const ss = ctx.o.pageSize === "A5" ? t.page.a5SpaceScale : 1;
  const size = cols >= T.narrowFrom ? T.narrowSize * ts : t.type.tableText.size * ts;
  const needPt = mins.reduce((a, b) => a + b, 0) * (size / (t.type.tableText.size * ts));
  ctx.tables++;
  const head = inlinePlain(tb.children[0]?.children[0]?.children ?? []).trim();
  const name = `table ${ctx.tables}${head ? ` ("${head}" …)` : ""}`;
  // A landscape page can start only at the top level of a plain note.
  const canFlip = !nested(ctx) && ctx.o.type === "default";
  // md-table decides from real measurements; this estimate only names the table. A
  // table md-table can move to a landscape page is judged at that page's width.
  const landMm = widthFor(ctx, "landscape");
  const flips = canFlip && ctx.o.orientation === "portrait" && ctx.widthMm < landMm;
  const tooWide = (mm: number) => needPt * (T.floorSize / size) > (mm - (cols - 1) * T.columnGap * ss) / MM_PER_PT;
  if (tooWide(ctx.widthMm) && (!flips || tooWide(landMm))) {
    const where = flips ? "even on a landscape page" : "for the page";
    ctx.warnings.push(`${name} is likely too wide ${where} at ${T.floorSize} pt: it prints as one card per row`);
  }
  ctx.inTable = true;
  const headerNotes: string[] = [];
  const rows = tb.children.map((r, y) => {
    const cells = r.children.slice(0, cols).map((cell, x) => {
      ctx.headerNotes = y === 0 ? headerNotes : null;
      const body = inline(cell.children, ctx);
      ctx.headerNotes = null;
      return dataCell[y]![x] ? `[#cell-data[${body}]]` : `[${body}]`;
    });
    while (cells.length < cols) cells.push("[]");
    return `(${cells.join(", ")},)`;
  });
  ctx.inTable = false;
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const pairs = (list: Map<string, string>[]) => list.map((m) => `(${[...m].map(([k, w]) => `(${str(k)}, ${str(w)})`).join(", ")}${m.size === 1 ? "," : ""})`).join(", ");
  return `#md-table((${align.map((a) => str(a)).join(", ")},), (${mins.map(r1).join(", ")},), (${maxs.map(r1).join(", ")},), (${rows.join(", ")},), words: (${pairs(longest)},), lines: (${pairs(widest)},), can-flip: ${canFlip}${headerNotes.length ? `, notes: [${headerNotes.join("")}]` : ""})`;
}

function calloutLook(kind: string, ctx: Ctx): string {
  const groups = ctx.tokens.callouts as Record<string, string[]>;
  for (const [look, kinds] of Object.entries(groups)) if (kinds.includes(kind)) return look;
  return "neutral";
}

function callout(c: CalloutNode, ctx: Ctx): string {
  const look = calloutLook(c.kind, ctx);
  const label = labelFor(ctx.tokens, ctx.o.lang, c.written);
  const title = c.title ? `[${inline(c.title, ctx)}]` : "none";
  const folded = c.fold === "-";
  const ins = ctx.tokens.component.callout.inset;
  ctx.calloutDepth++;
  // Two levels at most; deeper callouts flatten into their parent's level.
  const body = folded ? "" : withWidth(ctx, ctx.widthMm - space(ctx, ins[1]! + ins[3]!), () => blocksOut(c.children, ctx));
  ctx.calloutDepth--;
  return `#callout(${str(look)}, ${str(label)}, title: ${title}, folded: ${folded}, depth: ${Math.min(ctx.calloutDepth, 1)})[\n${body}\n]`;
}

interface Directive {
  name: string;
  children: RootContent[];
}

/** remark-directive puts `:::tip[Label]` in a first paragraph flagged as the label. */
function directiveParts(d: Directive): { title: PhrasingContent[] | null; body: RootContent[] } {
  const first = d.children[0] as (Paragraph & { data?: { directiveLabel?: boolean } }) | undefined;
  if (first?.type === "paragraph" && first.data?.directiveLabel) return { title: first.children, body: d.children.slice(1) };
  return { title: null, body: d.children };
}

/** A `:::margin[Term]` body, with the term leading its first paragraph as `**Term**` would. */
function marginBody(d: Directive): RootContent[] {
  const { title, body } = directiveParts(d);
  if (!title?.length) return body;
  const term: PhrasingContent = { type: "strong", children: title };
  const first = body[0];
  if (first?.type === "paragraph") return [{ ...first, children: [term, { type: "text", value: " " }, ...first.children] }, ...body.slice(1)];
  return [{ type: "paragraph", children: [term] }, ...body];
}

const isDirective = (n: RootContent, name: string): boolean =>
  n.type === "containerDirective" && (n as unknown as Directive).name.toLowerCase() === name;

function directive(d: Directive, ctx: Ctx): string {
  const name = d.name.toLowerCase();
  const { title, body } = directiveParts(d);
  if (name === "signature") return signatureOut(body, ctx);
  if (name === "margin") return `#margin-note[\n${inContainer(ctx, () => blocksOut(marginBody(d), ctx))}\n]`;
  if (name === "landscape" || name === "portrait") return orientOut(d, ctx, (kids) => blocksOut(kids, ctx));
  const kinds = Object.values(ctx.tokens.callouts as Record<string, string[]>).flat();
  if (kinds.includes(name)) {
    return callout({ type: "callout", kind: name, written: d.name, title, fold: "", children: body }, ctx);
  }
  return blocksOut(body, ctx);
}

/**
 * `:::signature`: a sign-off. Its last line is the name, set like a signature;
 * the lines before it ("Warm regards,") are the closing, in body text.
 */
function signatureOut(body: RootContent[], ctx: Ctx): string {
  const lines: PhrasingContent[][] = [];
  for (const b of body) {
    if (b.type !== "paragraph") continue;
    let line: PhrasingContent[] = [];
    for (const n of b.children) {
      if (n.type === "break") { lines.push(line); line = []; continue; }
      if (n.type === "text" && n.value.includes("\n")) {
        const parts = n.value.split("\n");
        parts.forEach((v, i) => {
          if (i > 0) { lines.push(line); line = []; }
          if (v.trim()) line.push({ type: "text", value: v });
        });
        continue;
      }
      line.push(n);
    }
    lines.push(line);
  }
  const kept = lines.filter((l) => l.length);
  if (!kept.length) return "";
  // The name prints in the signature face, so its own bold or italics would only fight it.
  const name = inline([{ type: "text", value: inlinePlain(kept.at(-1)!).trim() }], ctx);
  const closing = kept.slice(0, -1).map((l) => `[${inline(l, ctx)}]`);
  return `#signature((${closing.join(", ")}${closing.length === 1 ? "," : ""}), [${name}])`;
}

/** The lesson summary band; only lessonBody emits it, at the top level. */
function summaryRow(n: RootContent, ctx: Ctx): string {
  const kids = n.type === "callout" ? n.children : directiveParts(n as unknown as Directive).body;
  return `#summary-row(${str(labelFor(ctx.tokens, ctx.o.lang, "summary"))})[\n${inContainer(ctx, () => blocksOut(kids, ctx))}\n]`;
}

function embed(e: EmbedNode, ctx: Ctx): string {
  const d = (e as unknown as { data?: EmbedData }).data;
  if (!d || d.kind === "missing") return `#missing-ref(${str(e.target)})`;
  if (d.kind === "image") {
    const n = ++ctx.fig;
    const id = (e as unknown as { refId?: string }).refId;
    return `${refTarget(id, "fig", n, ctx)}#figure-image(${n}, ${imageOut(d.path!, d.svg)}, width-px: ${e.size ?? d.naturalPx ?? "none"}, caption: none)`;
  }
  if (d.kind === "file") return `#file-ref(${str(d.label ?? e.target)})`;
  if (ctx.embedDepth > 0 || !d.tree) return `#missing-ref(${str(e.target)})`;
  ctx.embedDepth++;
  // The embedded note's footnotes and headings are its own.
  const saved = { section: ctx.section, footnotes: ctx.footnotes, noted: ctx.noted, fnScope: ctx.fnScope, anchors: ctx.anchors };
  ctx.footnotes = new Map();
  ctx.anchors = new Map();
  ctx.noted = new Set();
  ctx.fnScope = `mdpdf-fn-e${++ctx.embeds}`;
  collectFootnotes(d.tree, ctx);
  collectAnchors(d.tree, ctx);
  // Embedded headings drop one level.
  const kids = d.tree.children.map((k) => (k.type === "heading" ? { ...k, depth: Math.min(k.depth + 1, 6) as Heading["depth"] } : k));
  const body = withWidth(ctx, ctx.widthMm - space(ctx, ctx.tokens.component.embed.inset), () =>
    blocksOut(kids.filter((k) => k.type !== "footnoteDefinition"), ctx));
  Object.assign(ctx, saved);
  ctx.embedDepth--;
  return `#note-embed(${str(d.label ?? e.target)})[\n${body}\n]`;
}

interface Row {
  kind: "row" | "qa" | "summary" | "break" | "orient";
  level: number;
  num: string | null;
  heading: Heading | null;
  cues: RootContent[][];
  body: RootContent[];
  answer?: CalloutNode;
  question?: List;
  summary?: RootContent;
  /** The `:::landscape` / `:::portrait` directive of an orient row. */
  directive?: Directive;
}

/**
 * Numbers a lesson's `##` sections in reading order, orientation runs included,
 * before any row is rendered: a run's rows render later than the rows after it.
 */
function numberSections(nodes: RootContent[], ctx: Ctx, map = new Map<Heading, string>()): Map<Heading, string> {
  for (const n of nodes) {
    if (n.type === "heading" && n.depth <= 2) map.set(n, String(++ctx.section));
    else if (isDirective(n, "landscape") || isDirective(n, "portrait")) numberSections((n as unknown as Directive).children, ctx, map);
  }
  return map;
}

/**
 * Lesson layout: one grid row per `##`, per `###` and per knowledge-check question.
 * The cue cell holds the heading plus that heading's `:::margin` cues, so a cue
 * can only ever sit beside its own text. Rows are collected first and rendered in
 * reading order afterwards, so a footnote belongs to its first citation.
 */
function lessonBody(nodes: RootContent[], ctx: Ctx): string {
  const rows: Row[] = [];
  let cur: Row | null = null;
  const nums = (ctx.sectionNums ??= numberSections(nodes, ctx));
  const start = (level: number, h: Heading | null): Row => {
    let num = h ? stepNumber(h) : null;
    if (level === 2 && h && ctx.o.sectionNumbers && !num) num = nums.get(h) ?? null;
    const r: Row = { kind: "row", level, num, heading: h, cues: [], body: [] };
    rows.push(r);
    return r;
  };
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    if (n.type === "heading" && n.depth <= 3) {
      cur = start(Math.max(n.depth, 2), n);
      continue;
    }
    if (isPageBreak(n) || isDirective(n, "landscape") || isDirective(n, "portrait")) {
      rows.push({ kind: isPageBreak(n) ? "break" : "orient", level: 0, num: null, heading: null, cues: [], body: [], directive: n as unknown as Directive });
      cur = null;
      continue;
    }
    if (isDirective(n, "margin")) {
      cur ??= start(0, null);
      cur.cues.push(marginBody(n as unknown as Directive));
      continue;
    }
    const next = nodes[i + 1];
    if (n.type === "list" && n.ordered && next?.type === "callout" && next.fold === "-" && n.children.length === 1) {
      rows.push({ kind: "qa", level: 0, num: String(n.start ?? 1), heading: null, cues: [], body: [], answer: next, question: n });
      i++;
      cur = null;
      continue;
    }
    if ((n.type === "callout" && n.kind === "summary") || isDirective(n, "summary")) {
      rows.push({ kind: "summary", level: 0, num: null, heading: null, cues: [], body: [], summary: n });
      cur = null;
      continue;
    }
    cur ??= start(0, null);
    cur.body.push(n);
  }
  // A `---` closing a row is redundant: the next section draws its own hairline.
  for (const r of rows) while (r.body.at(-1)?.type === "thematicBreak") r.body.pop();
  const out: string[] = [];
  let firstSection = true;
  // A `##` with nothing of its own, straight before a `###`, joins that row: both
  // headings stack in one cue, so the section heading can't be left alone at a page end.
  let carry: Row | null = null;
  for (let ri = 0; ri < rows.length; ri++) {
    const r = rows[ri]!;
    const next = rows[ri + 1];
    if (r.kind === "row" && r.level === 2 && !r.body.length && !r.cues.length && next?.kind === "row" && next.level === 3) {
      carry = r;
      continue;
    }
    if (r.kind === "summary") {
      out.push(summaryRow(r.summary!, ctx));
      continue;
    }
    if (r.kind === "break") {
      out.push("#pagebreak(weak: true)");
      continue;
    }
    if (r.kind === "orient") {
      out.push(orientOut(r.directive!, ctx, (kids) => lessonBody(kids, ctx)));
      continue;
    }
    if (r.kind === "qa") {
      const a = r.answer!;
      const label = labelFor(ctx.tokens, ctx.o.lang, a.title ? inlinePlain(a.title) : "answer");
      const q = r.question!.children[0]!;
      const qBody = withWidth(ctx, ctx.widthMm - space(ctx, ctx.tokens.space.numeralColumn), () =>
        q.children.map((c) => (c.type === "paragraph" ? inline(c.children, ctx) : block(c, ctx))).join("\n\n"));
      ctx.calloutDepth++;
      const answer = cueOut(a.children, ctx);
      ctx.calloutDepth--;
      out.push(`#lesson-qa(id: ${++ctx.row}, ${str(r.num!)}, ${str(label)}, [\n${answer}\n])[\n${qBody}\n]`);
      continue;
    }
    const sectionHead = carry?.heading ? headingParts(carry.heading, ctx).body : null;
    const head = r.heading ? headingParts(r.heading, ctx).body : null;
    const cues = r.cues.map((c) => `[\n${inContainer(ctx, () => cueOut(c, ctx))}\n]`).join(", ");
    const body = blocksOut(r.body, ctx);
    const rule = r.level === 2 || firstSection || carry !== null;
    firstSection = false;
    const section = carry ? `section: [${sectionHead ?? ""}], section-num: ${carry.num ? str(carry.num) : "none"}, ` : "";
    // The running head repeats the section name on later pages; its copy carries no footnotes.
    const runFrom = carry?.heading ?? (r.level === 2 ? r.heading : null);
    const run = runFrom ? `run: [${plainHead(runFrom, ctx, false)}], ` : "";
    // The contents list shows each heading without its footnotes or link notes.
    const toc = `${carry?.heading ? `section-toc: [${plainHead(carry.heading, ctx)}], ` : ""}${r.heading ? `head-toc: [${plainHead(r.heading, ctx)}], ` : ""}`;
    carry = null;
    out.push(
      `#lesson-row(id: ${++ctx.row}, ${section}${run}${toc}level: ${r.level}, num: ${r.num ? str(r.num) : "none"}, head: ${head !== null ? `[${head}]` : "none"}, cues: (${cues}${r.cues.length === 1 ? "," : ""}), rule: ${rule})[\n${body}\n]`,
    );
  }
  return out.join("\n\n");
}

/** Inline content without footnote references, and links reduced to their text. */
function withoutNotes(nodes: PhrasingContent[]): PhrasingContent[] {
  return nodes.flatMap((n): PhrasingContent[] => {
    if (n.type === "footnoteReference") return [];
    if (n.type === "link") return withoutNotes(n.children);
    if ("children" in n) return [{ ...n, children: withoutNotes(n.children as PhrasingContent[]) } as PhrasingContent];
    return [n];
  });
}

/**
 * A heading's link name, made the way GitHub does: lower case, spaces as hyphens,
 * punctuation dropped. Obsidian's `#My%20Heading` comes out the same.
 */
function slug(text: string): string {
  return text.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "").replace(/ /g, "-");
}

/** Registers a heading and returns its label. A repeated name gets `-1`, `-2`, as on GitHub. */
function anchorFor(text: string, ctx: Ctx): string {
  const base = slug(text);
  let name = base;
  for (let i = 1; ctx.anchors.has(name); i++) name = `${base}-${i}`;
  const label = `mdpdf-sec-${++ctx.anchorCount}`;
  ctx.anchors.set(name, label);
  return label;
}

/** Gives every heading of one note its label. An embedded note is a tree of its own. */
function collectAnchors(node: Root | RootContent, ctx: Ctx): void {
  if (node.type === "heading") node.data = { ...node.data, anchor: anchorFor(inlinePlain(node.children), ctx) } as Heading["data"];
  if ("children" in node) for (const k of node.children as RootContent[]) collectAnchors(k, ctx);
}

/** The label a `#…` link points at, or undefined. Obsidian's `#A#B` means B under A. */
function anchorOf(url: string, ctx: Ctx): string | undefined {
  let name = url.slice(url.lastIndexOf("#") + 1);
  try {
    name = decodeURIComponent(name);
  } catch {
    // A stray `%`: the name as written.
  }
  return ctx.anchors.get(slug(name));
}

/** Every cross-reference id set on a figure, image embed or display equation, embedded notes included. */
function collectIds(node: Root | RootContent, ids = new Set<string>()): Set<string> {
  const n = node as { data?: { id?: string; tree?: Root }; refId?: string; children?: RootContent[] };
  if (n.data?.id) ids.add(n.data.id);
  if (n.refId) ids.add(n.refId);
  if (n.data?.tree) collectIds(n.data.tree, ids);
  for (const k of n.children ?? []) collectIds(k, ids);
  return ids;
}

/** The text of inline content, without HTML tags and comments. */
function inlinePlain(nodes: PhrasingContent[]): string {
  return nodes.map((n) => (n.type === "html" ? "" : "value" in n ? String(n.value) : "children" in n ? inlinePlain(n.children as PhrasingContent[]) : "")).join("");
}

/** Inline Markdown inside an alt text or diagram title: code, emphasis, links, maths. */
function captionOut(s: string, ctx: Ctx): string {
  const first = parseMarkdown(s).children[0];
  return first?.type === "paragraph" ? inline(first.children, ctx) : escapeMarkup(s);
}

/** `<sup>`, `<sub>`, `<u>` and `<kbd>` with their closing tag become one node holding what is between. */
const TAGS = new Set(["sup", "sub", "u", "kbd"]);
interface TagNode { type: "htmlTag"; tag: string; children: PhrasingContent[] }

function groupTags(nodes: PhrasingContent[]): PhrasingContent[] {
  const out: PhrasingContent[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    const open = n.type === "html" ? /^<([a-z]+)>$/i.exec(n.value.trim()) : null;
    const tag = open?.[1]!.toLowerCase();
    if (tag && TAGS.has(tag)) {
      const close = nodes.findIndex((m, j) => j > i && m.type === "html" && m.value.trim().toLowerCase() === `</${tag}>`);
      if (close > i) {
        out.push({ type: "htmlTag", tag, children: groupTags(nodes.slice(i + 1, close)) } as unknown as PhrasingContent);
        i = close;
        continue;
      }
    }
    out.push(n);
  }
  return out;
}

const XREF = /\[@((?:fig|eq):[\w.-]+)\]/g;

/** Text with `[@fig:x]` / `[@eq:y]` cross-references resolved by the template. */
function textOut(value: string, ctx: Ctx): string {
  let out = "";
  let last = 0;
  for (const m of value.matchAll(XREF)) {
    if (!ctx.knownIds.has(m[1]!)) ctx.warnings.push(`cross-reference [@${m[1]}] has no target: it prints as written`);
    out += escapeMarkup(keepUnits(value.slice(last, m.index))) + `#xref(${str(m[1]!)})`;
    last = m.index! + m[0].length;
  }
  return out + escapeMarkup(keepUnits(value.slice(last)));
}

export function inline(input: PhrasingContent[], ctx: Ctx): string {
  const nodes = groupTags(input);
  let out = "";
  let marker = false;
  for (const n of nodes) {
    const s = inlineNode(n, ctx);
    const note = /^#note(-again)?\(/.test(s);
    // Two markers in a row would read as one number ("¹²" for 1 and 2).
    if (note && marker) out += "#note-sep()";
    out += s;
    marker = note || /^#link-note\(/.test(s);
  }
  return out;
}

/**
 * A footnote's paragraphs and blocks. It prints at the foot of the page at the full
 * text width, so nothing about the place that cites it (list depth, callout, table
 * header, narrow cue) may carry over.
 */
function footnoteBody(def: FootnoteDefinition, ctx: Ctx): string {
  const saved = { widthMm: ctx.widthMm, inCue: ctx.inCue, listDepth: ctx.listDepth, calloutDepth: ctx.calloutDepth, inTable: ctx.inTable, headerNotes: ctx.headerNotes };
  // Twice the number column leaves room for three-digit numbers, which widen it.
  const widthMm = textWidthMm(ctx.tokens, ctx.o.pageSize, ctx.orient) - 2 * space(ctx, ctx.tokens.component.footnote.numberColumn);
  Object.assign(ctx, { widthMm, inCue: false, listDepth: 0, calloutDepth: 0, inTable: false, headerNotes: null });
  const body = inContainer(ctx, () =>
    def.children.map((c) => (c.type === "paragraph" ? inline(c.children, ctx) : block(c, ctx))).filter(Boolean).join("\n\n"));
  Object.assign(ctx, saved);
  return body;
}

function inlineNode(n: PhrasingContent, ctx: Ctx): string {
  switch (n.type) {
    case "text": return textOut(n.value, ctx);
    case "strong": return `#strong[${inline(n.children, ctx)}]`;
    case "emphasis": return `#emph[${inline(n.children, ctx)}]`;
    case "delete": return `#struck[${inline(n.children, ctx)}]`;
    case "highlight": return `#marked[${inline(n.children, ctx)}]`;
    case "inlineCode": return `#icode(${str(ctx.inTable ? n.value.replace(/([._/])(?=\S)/g, "$1\u200B") : n.value)})`;
    case "inlineMath": return mathOut(n.value, false, ctx);
    case "break": return `#linebreak()`;
    case "tag": return `#tag(${str(n.value)})`;
    case "link": {
      const text = inline(n.children, ctx);
      const plain = inlinePlain(n.children);
      // `[x]()` is a placeholder: print the text, there is nowhere to point.
      if (!n.url.trim() || n.url.trim() === "#") return text;
      if (n.url.startsWith("#")) {
        const label = anchorOf(n.url, ctx);
        // Inside an embed, the heading may be in a part of its note that isn't here.
        if (!label && !ctx.embedDepth) ctx.warnings.push(`link to ${n.url}: no heading has that name, so only its text prints`);
        if (label) ctx.jumps.add(label);
        if (!label) return text;
        // Obsidian's `[[#Heading]]` prints as plain text, like its other links.
        const plainLook = (n.data as { wiki?: boolean } | undefined)?.wiki;
        return `#jump(${str(label)}${plainLook ? "" : ", under: true"})[${text}]`;
      }
      const bare = n.url.replace(/^(?:https?:\/\/|mailto:)/, "");
      // Without a scheme it is a file name, which means nothing in a PDF.
      if (plain === n.url || plain === bare) return `#url-text(${/^[a-z][a-z0-9+.-]*:/i.test(n.url) ? str(n.url) : "none"}, ${str(/^mailto:/.test(plain) ? bare : plain)})`;
      return `#link-note(${str(n.url)})[${text}]`;
    }
    case "footnoteReference": {
      const def = ctx.footnotes.get(n.identifier);
      if (!def || ctx.expanding.has(n.identifier)) return escapeMarkup(`[^${n.label ?? n.identifier}]`);
      // A second reference points at the first note instead of repeating it.
      const key = `${ctx.fnScope}-${n.identifier}`;
      if (ctx.noted.has(key)) return `#note-again(${str(key)})`;
      ctx.noted.add(key);
      ctx.expanding.add(n.identifier);
      const body = footnoteBody(def, ctx);
      ctx.expanding.delete(n.identifier);
      if (ctx.headerNotes) {
        ctx.headerNotes.push(`#note(${str(key)})[${body}]`);
        return `#note-again(${str(key)})`;
      }
      return `#note(${str(key)})[${body}]`;
    }
    case "image": {
      const d = (n.data ?? {}) as ImageData;
      return d.path ? `#inline-image(${imageOut(d.path, d.svg)})` : `#missing-ref(${str(n.url)})`;
    }
    case "embed": {
      const d = (n as unknown as { data?: EmbedData }).data;
      if (d?.kind === "image") return `#inline-image(${imageOut(d.path!, d.svg)})`;
      return `#missing-ref(${str(n.target)})`;
    }
    case "html": {
      const v = n.value.trim();
      if (/^<br\s*\/?>$/i.test(v)) return `#linebreak()`;
      // Warn once per opening tag; closing tags and comments drop quietly.
      if (!/^<\/|^<!--/.test(v)) ctx.warnings.push(`HTML dropped: ${v.slice(0, 60)}`);
      return "";
    }
    default: {
      const t = n as unknown as TagNode;
      if (t.type === "htmlTag") {
        const body = inline(t.children, ctx);
        return t.tag === "sup" ? `#super[${body}]` : t.tag === "sub" ? `#sub[${body}]` : t.tag === "u" ? `#uline[${body}]` : `#kbd[${body}]`;
      }
      if ("children" in n) return inline((n as { children: PhrasingContent[] }).children, ctx);
      if ("value" in n) return escapeMarkup(String((n as { value: unknown }).value));
      return "";
    }
  }
}
