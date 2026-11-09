/**
 * mdast → Typst markup. Every construct becomes a call to a template function in
 * typst/mdpdf/lib.typ; this module decides structure (figures, lesson rows,
 * numbering), the template decides looks.
 */
import type {
  Root, RootContent, PhrasingContent, Heading, List, ListItem, Table, Code, FootnoteDefinition, Paragraph, Image,
} from "mdast";
import { parseMarkdown, type CalloutNode, type EmbedNode } from "../parse/markdown.js";
import type { ResolvedOptions } from "../options.js";
import { bodyWidthMm, labelFor, resolveTheme, toTypst, type Tokens } from "../theme.js";
import { escapeMarkup, str } from "./escape.js";
import { wrapCode } from "./code-wrap.js";
import { unknownCommands } from "./latex.js";
import { fenceInfo } from "../parse/fence.js";
import type { EmbedData, ImageData, MermaidData } from "../prepare/data.js";

export interface DocMeta {
  title: PhrasingContent[] | null;
  subtitle: string | undefined;
  date: string | undefined;
  locator: string | undefined;
  series: string | undefined;
}

interface Ctx {
  o: ResolvedOptions;
  tokens: Tokens;
  fig: number;
  code: number;
  footnotes: Map<string, FootnoteDefinition>;
  /** Width available to the block being generated, for code wrapping. */
  widthMm: number;
  listDepth: number;
  calloutDepth: number;
  embedDepth: number;
  section: number;
  /** Cue column width, for code inside cues and answers. */
  cueMm: number;
  /** Footnotes already emitted (referenced again by label) and ones being expanded (loop guard). */
  noted: Set<string>;
  /** Label prefix for footnotes; each embedded note gets its own so labels never collide. */
  fnScope: string;
  embeds: number;
  expanding: Set<string>;
  warnings: string[];
  /** Inside a table cell, inline code may break after `.`, `_` and `/`. */
  inTable: boolean;
  row: number;
}

const MM_PER_PT = 25.4 / 72;

/** Functions lib.typ's make() returns; the generated document binds each by name. */
export const TEMPLATE_FUNCS = [
  "mdpdf", "title-block", "sec-heading", "step-body", "bullet-list", "num-list", "task-list", "icode", "imath",
  "marked", "struck", "tag", "url-text", "link-note", "note", "inline-image", "missing-ref", "file-ref", "callout",
  "code-block", "md-table", "cell-data", "figure-image", "figure-diagram", "display-math", "quote-block", "hrule",
  "note-embed", "margin-note", "lesson-row", "lesson-qa", "summary-row", "note-again", "note-sep", "lead-in",
];

export function generate(tree: Root, o: ResolvedOptions, tokens: Tokens, meta: DocMeta, warnings: string[] = []): string {
  const page = tokens.page[o.pageSize];
  const ctx: Ctx = {
    o, tokens, fig: 0, code: 0, footnotes: new Map(), listDepth: 0, calloutDepth: 0, embedDepth: 0, section: 0,
    widthMm: bodyWidthMm(tokens, o),
    cueMm: page.cue, noted: new Set(), fnScope: "mdpdf-fn", embeds: 0, expanding: new Set(), warnings, inTable: false, row: 0,
  };
  collectFootnotes(tree, ctx);

  const theme = resolveTheme(tokens, o);
  const head = [
    `#import "@local/mdpdf:0.1.0": make`,
    `#let theme = ${toTypst(theme)}`,
    `#let (${TEMPLATE_FUNCS.join(", ")}) = make(theme)`,
    `#show: mdpdf.with(locator: ${optContent(meta.locator)}, series: ${optContent(meta.series)}, author: ${o.author ? str(o.author) : "none"})`,
    "",
  ];
  const title = meta.title
    ? `#title-block([${inline(meta.title, ctx)}], subtitle: ${optContent(meta.subtitle)}, date: ${optContent(meta.date)})\n`
    : "";
  const blocks = tree.children.filter((n) => n.type !== "footnoteDefinition" && n.type !== "definition");
  const body = o.type === "lesson" ? lessonBody(blocks, ctx) : blocksOut(blocks, ctx);
  return head.join("\n") + title + "\n" + body + "\n";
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

// ---------------------------------------------------------------- blocks

function blocksOut(nodes: RootContent[], ctx: Ctx): string {
  const out: string[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    // Default layout: content under a numbered `### 4. Step` hangs at the numeral column.
    if (ctx.o.type === "default" && n.type === "heading" && n.depth === 3 && stepNumber(n)) {
      out.push(block(n, ctx));
      let j = i + 1;
      while (j < nodes.length && !(nodes[j]!.type === "heading" && (nodes[j] as Heading).depth <= 3)) j++;
      // A `---` closing the step belongs to the next heading, which carries it.
      const end = j < nodes.length && j - 1 > i && nodes[j - 1]!.type === "thematicBreak" ? j - 1 : j;
      const inner = withWidth(ctx, ctx.widthMm - ctx.tokens.space.numeralColumn, () => blocksOut(nodes.slice(i + 1, end), ctx));
      if (inner) out.push(`#step-body[\n${inner}\n]`);
      i = end - 1;
      continue;
    }
    // A `---` right before a heading travels with it (see sec-heading).
    if (n.type === "thematicBreak" && nodes[i + 1]?.type === "heading") {
      out.push(heading(nodes[i + 1] as Heading, ctx, true));
      i++;
      continue;
    }
    out.push(block(n, ctx));
  }
  return out.filter(Boolean).join("\n\n");
}

/** True while generating inside a container, where a page break is not allowed. */
function nested(ctx: Ctx): boolean {
  return ctx.calloutDepth > 0 || ctx.embedDepth > 0 || ctx.listDepth > 0;
}

function block(n: RootContent, ctx: Ctx): string {
  switch (n.type) {
    case "paragraph": return paragraph(n, ctx);
    case "heading": return heading(n, ctx);
    case "list": return list(n, ctx);
    case "code": return code(n, ctx);
    case "math": return mathOut(n.value, true, ctx);
    case "table": return table(n, ctx);
    case "blockquote": return `#quote-block[\n${blocksOut(n.children, ctx)}\n]`;
    case "callout": return callout(n, ctx);
    case "thematicBreak": return `#hrule()`;
    case "containerDirective": return directive(n as never, ctx);
    case "html":
      if (n.value.trim()) ctx.warnings.push(`HTML block dropped: ${n.value.trim().split("\n")[0]!.slice(0, 60)}`);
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

/** A paragraph holding only an image (or an image embed) becomes a numbered figure. */
function paragraph(p: Paragraph, ctx: Ctx): string {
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

function figureImage(img: Image, ctx: Ctx): string {
  const d = (img.data ?? {}) as ImageData;
  if (!d.path) return `#missing-ref(${str(img.url)})`;
  const n = ++ctx.fig;
  const caption = img.alt ? `[${captionOut(img.alt, ctx)}]` : "none";
  return `#figure-image(${n}, read(${str(d.path)}, encoding: none), width-px: ${d.width ?? d.naturalPx ?? "none"}, caption: ${caption})`;
}

/** The `4` of a `### 4. Step` heading, or null. Pure: safe to call before rendering. */
function stepNumber(h: Heading): string | null {
  const first = h.children[0];
  return first?.type === "text" ? (/^(\d+)\.\s+/.exec(first.value)?.[1] ?? null) : null;
}

/** A heading's step number and its rendered text without it. Renders once: inline output has side effects (footnotes). */
function headingParts(h: Heading, ctx: Ctx): { num: string | null; body: string } {
  const num = stepNumber(h);
  const first = h.children[0];
  const kids = num && first?.type === "text"
    ? [{ ...first, value: first.value.replace(/^\d+\.\s+/, "") }, ...h.children.slice(1)]
    : h.children;
  return { num, body: inline(kids, ctx) };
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
  return `#sec-heading(${level}, num: ${numeral ? str(numeral) : "none"}, keep: ${nested(ctx) ? "false" : "true"}${rule ? ", rule: true" : ""})[${body}]`;
}

function list(l: List, ctx: Ctx): string {
  const depth = ctx.listDepth;
  ctx.listDepth++;
  const items = l.children.map((it) => listItem(it, ctx));
  ctx.listDepth--;
  // Any task item makes a task list; plain items in it keep a bullet.
  if (l.children.some((it) => typeof it.checked === "boolean")) {
    const arr = l.children.map((it, i) => `(done: ${typeof it.checked === "boolean" ? String(it.checked) : "none"}, body: [${items[i]}])`);
    return `#task-list(depth: ${depth}, (${arr.join(", ")},))`;
  }
  const arr = items.map((x) => `[${x}]`).join(", ");
  if (l.ordered) return `#num-list(depth: ${depth}, start: ${l.start ?? 1}, (${arr},))`;
  return `#bullet-list(depth: ${depth}, (${arr},))`;
}

function listItem(it: ListItem, ctx: Ctx): string {
  return withWidth(ctx, ctx.widthMm - ctx.tokens.space.bulletColumn, () =>
    it.children.map((c) => (c.type === "paragraph" ? inline(c.children, ctx) : block(c, ctx))).join("\n\n"));
}

const LANG_LABEL: Record<string, string> = {
  py: "PYTHON", python: "PYTHON", pyspark: "PYSPARK", js: "JAVASCRIPT", ts: "TYPESCRIPT", sh: "SHELL", bash: "BASH",
  zsh: "ZSH", conf: "CONF", yml: "YAML", md: "MARKDOWN", rs: "RUST", rb: "RUBY",
};

/** LaTeX mitex can't convert prints as code, with a warning, instead of failing the build. */
function mathOut(tex: string, display: boolean, ctx: Ctx): string {
  const bad = unknownCommands(tex);
  if (!bad.length) return display ? `#display-math(${str(tex)})` : `#imath(${str(tex)})`;
  ctx.warnings.push(`unsupported LaTeX ${bad.map((b) => "\\" + b).join(", ")}: printed as code`);
  const src = display ? `$$${tex}$$` : `$${tex}$`;
  return display ? code({ type: "code", lang: "latex", meta: null, value: src }, ctx) : `#icode(${str(src)})`;
}

function code(c: Code, ctx: Ctx): string {
  const info = fenceInfo(c.lang, c.meta);
  if (info.lang.toLowerCase() === "mermaid") return mermaid(c, ctx);
  const t = ctx.tokens;
  const size = t.type.code.size * (ctx.o.pageSize === "A5" ? t.page.a5TypeScale : 1);
  const adv = t.fonts.monoAdvanceEm[t.fonts[ctx.o.font].mono] as number;
  const inset = t.component.code.panelInset[1] * (ctx.o.pageSize === "A5" ? t.page.a5SpaceScale : 1);
  const cols = Math.floor((ctx.widthMm - 2 * inset) / (size * adv * MM_PER_PT));
  const w = wrapCode(c.value, cols, t.component.code.hangCh);
  const label = info.label ? info.label.toUpperCase() : info.lang ? (LANG_LABEL[info.lang] ?? info.lang.toUpperCase()) : null;
  const id = ++ctx.code;
  const cont = w.cont.map(([n, col]) => `(${n}, ${col})`).join(", ");
  return `#code-block(${id}, ${str(w.lines.join("\n"))}, lang: ${info.lang ? str(info.lang) : "none"}, label: ${label ? str(label) : "none"}, title: ${info.title ? str(info.title) : "none"}, cont: (${cont}${w.cont.length === 1 ? "," : ""}))`;
}

function mermaid(c: Code, ctx: Ctx): string {
  const d = (c.data ?? {}) as MermaidData;
  if (!d.svg) return code({ ...c, value: d.source ?? c.value, lang: "text", meta: 'lang-label="MERMAID"', data: undefined }, ctx);
  const n = ++ctx.fig;
  const caption = d.title ? `[${captionOut(d.title, ctx)}]` : "none";
  if (d.pdf) return `#figure-diagram(${n}, ${str(d.pdf)}, caption: ${caption}, format: "pdf")`;
  return `#figure-diagram(${n}, ${str(d.svg)}, caption: ${caption})`;
}

// Mirrors the design's rule: a value cell that is all figures sets in the mono face.
const DATA_CELL = /^[\d\s:·.,%×x+\-−]+$/;

/**
 * GFM tables: the header row sets the column count (extra cells are dropped, as
 * GFM does). Each column's min (longest word or label) and max (one-line width)
 * are estimated in pt from character counts; the template lays out from those.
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
  const label = t.type.label.size * ts * (T.labelCharEm + t.type.label.tracking);
  const textEm = t.type.tableText.size * ts * T.textCharEm;
  const monoEm = t.type.tableData.size * ts * T.monoCharEm;
  ctx.inTable = true;
  const rows = tb.children.map((r, y) => {
    const cells = r.children.slice(0, cols).map((cell, x) => {
      const plain = inlinePlain(cell.children).trim();
      const data = y > 0 && x > 0 && plain !== "" && DATA_CELL.test(plain);
      const per = y === 0 ? label : data || cell.children.every((c) => c.type === "inlineCode") ? monoEm : textEm;
      // Labels and text break at spaces, code also at . _ /. A long label counted as
      // one word would squeeze the other columns below their own longest words.
      const words = plain.split(data || y === 0 ? /\s+/ : /[\s]+|(?<=[._/])/);
      mins[x] = Math.max(mins[x]!, ...words.map((w) => w.length * per));
      maxs[x] = Math.max(maxs[x]!, plain.length * per);
      const body = inline(cell.children, ctx);
      return data ? `[#cell-data[${body}]]` : `[${body}]`;
    });
    while (cells.length < cols) cells.push("[]");
    return `(${cells.join(", ")},)`;
  });
  ctx.inTable = false;
  const r1 = (n: number) => Math.round(n * 10) / 10;
  return `#md-table((${align.map((a) => str(a)).join(", ")},), (${mins.map(r1).join(", ")},), (${maxs.map(r1).join(", ")},), (${rows.join(", ")},))`;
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
  const body = folded ? "" : withWidth(ctx, ctx.widthMm - ins[1] - ins[3], () => blocksOut(c.children, ctx));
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
  if (name === "margin") return `#margin-note[\n${blocksOut(marginBody(d), ctx)}\n]`;
  const kinds = Object.values(ctx.tokens.callouts as Record<string, string[]>).flat();
  if (kinds.includes(name)) {
    return callout({ type: "callout", kind: name, written: d.name, title, fold: "", children: body }, ctx);
  }
  return blocksOut(body, ctx);
}

/** The lesson summary band; only lessonBody emits it, at the top level. */
function summaryRow(n: RootContent, ctx: Ctx): string {
  const kids = n.type === "callout" ? n.children : directiveParts(n as unknown as Directive).body;
  return `#summary-row(${str(labelFor(ctx.tokens, ctx.o.lang, "summary"))})[\n${blocksOut(kids, ctx)}\n]`;
}

function embed(e: EmbedNode, ctx: Ctx): string {
  const d = (e as unknown as { data?: EmbedData }).data;
  if (!d || d.kind === "missing") return `#missing-ref(${str(e.target)})`;
  if (d.kind === "image") {
    const n = ++ctx.fig;
    return `#figure-image(${n}, read(${str(d.path!)}, encoding: none), width-px: ${e.size ?? d.naturalPx ?? "none"}, caption: none)`;
  }
  if (d.kind === "file") return `#file-ref(${str(d.label ?? e.target)})`;
  if (ctx.embedDepth > 0 || !d.tree) return `#missing-ref(${str(e.target)})`;
  ctx.embedDepth++;
  // Embedded headings drop one level; the embedded note's footnotes are its own.
  const kids = d.tree.children.map((k) => (k.type === "heading" ? { ...k, depth: Math.min(k.depth + 1, 6) as Heading["depth"] } : k));
  const saved = { section: ctx.section, footnotes: ctx.footnotes, noted: ctx.noted, fnScope: ctx.fnScope };
  ctx.footnotes = new Map();
  ctx.noted = new Set();
  ctx.fnScope = `mdpdf-fn-e${++ctx.embeds}`;
  collectFootnotes(d.tree, ctx);
  const body = withWidth(ctx, ctx.widthMm - ctx.tokens.component.embed.inset, () =>
    blocksOut(kids.filter((k) => k.type !== "footnoteDefinition"), ctx));
  Object.assign(ctx, saved);
  ctx.embedDepth--;
  return `#note-embed(${str(d.label ?? e.target)})[\n${body}\n]`;
}

// ---------------------------------------------------------------- lesson

interface Row {
  kind: "row" | "qa" | "summary";
  level: number;
  num: string | null;
  heading: Heading | null;
  cues: RootContent[][];
  body: RootContent[];
  answer?: CalloutNode;
  question?: List;
  summary?: RootContent;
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
  const start = (level: number, h: Heading | null): Row => {
    let num = h ? stepNumber(h) : null;
    if (level === 2 && h) {
      ctx.section++;
      if (ctx.o.sectionNumbers && !num) num = String(ctx.section);
    }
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
    if (r.kind === "qa") {
      const a = r.answer!;
      const label = labelFor(ctx.tokens, ctx.o.lang, a.title ? inlinePlain(a.title) : "answer");
      const q = r.question!.children[0]!;
      const qBody = q.children.map((c) => (c.type === "paragraph" ? inline(c.children, ctx) : block(c, ctx))).join("\n\n");
      ctx.calloutDepth++;
      const answer = withWidth(ctx, ctx.cueMm, () => blocksOut(a.children, ctx));
      ctx.calloutDepth--;
      out.push(`#lesson-qa(id: ${++ctx.row}, ${str(r.num!)}, ${str(label)}, [\n${answer}\n])[\n${qBody}\n]`);
      continue;
    }
    const sectionHead = carry?.heading ? headingParts(carry.heading, ctx).body : null;
    const head = r.heading ? headingParts(r.heading, ctx).body : null;
    const cues = r.cues.map((c) => `[\n${withWidth(ctx, ctx.cueMm, () => blocksOut(c, ctx))}\n]`).join(", ");
    const body = blocksOut(r.body, ctx);
    const rule = r.level === 2 || firstSection || carry !== null;
    firstSection = false;
    const section = carry ? `section: [${sectionHead ?? ""}], section-num: ${carry.num ? str(carry.num) : "none"}, ` : "";
    // The running head repeats the section name on later pages; its copy carries no footnotes.
    const runFrom = carry?.heading ?? (r.level === 2 ? r.heading : null);
    const run = runFrom ? `run: [${inline(runHeadKids(runFrom), ctx)}], ` : "";
    carry = null;
    out.push(
      `#lesson-row(id: ${++ctx.row}, ${section}${run}level: ${r.level}, num: ${r.num ? str(r.num) : "none"}, head: ${head !== null ? `[${head}]` : "none"}, cues: (${cues}${r.cues.length === 1 ? "," : ""}), rule: ${rule})[\n${body}\n]`,
    );
  }
  return out.join("\n\n");
}

/** A heading's text for the running head: no step number, footnotes or link notes. */
function runHeadKids(h: Heading): PhrasingContent[] {
  const strip = (nodes: PhrasingContent[]): PhrasingContent[] =>
    nodes.flatMap((n): PhrasingContent[] => {
      if (n.type === "footnoteReference") return [];
      if (n.type === "link") return strip(n.children);
      if ("children" in n) return [{ ...n, children: strip(n.children as PhrasingContent[]) } as PhrasingContent];
      return [n];
    });
  const first = h.children[0];
  const kids = stepNumber(h) && first?.type === "text"
    ? [{ ...first, value: first.value.replace(/^\d+\.\s+/, "") }, ...h.children.slice(1)]
    : h.children;
  return strip(kids);
}

// ---------------------------------------------------------------- inline

function inlinePlain(nodes: PhrasingContent[]): string {
  return nodes.map((n) => ("value" in n ? String(n.value) : "children" in n ? inlinePlain(n.children as PhrasingContent[]) : "")).join("");
}

/** Inline Markdown inside an alt text or diagram title: code, emphasis, links, maths. */
function captionOut(s: string, ctx: Ctx): string {
  const first = parseMarkdown(s).children[0];
  return first?.type === "paragraph" ? inline(first.children, ctx) : escapeMarkup(s);
}

export function inline(nodes: PhrasingContent[], ctx: Ctx): string {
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

function inlineNode(n: PhrasingContent, ctx: Ctx): string {
  switch (n.type) {
    case "text": return escapeMarkup(keepUnits(n.value));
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
      if (!n.url.trim()) return text;
      if (/^mailto:/.test(n.url) || plain === n.url || plain === n.url.replace(/^https?:\/\//, "")) return `#url-text(${str(plain)})`;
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
      const body = def.children.map((c) => (c.type === "paragraph" ? inline(c.children, ctx) : block(c, ctx))).join(" ");
      ctx.expanding.delete(n.identifier);
      return `#note(${str(key)})[${body}]`;
    }
    case "image": {
      const p = ((n.data ?? {}) as ImageData).path;
      return p ? `#inline-image(read(${str(p)}, encoding: none))` : `#missing-ref(${str(n.url)})`;
    }
    case "embed": {
      const d = (n as unknown as { data?: EmbedData }).data;
      if (d?.kind === "image") return `#inline-image(read(${str(d.path!)}, encoding: none))`;
      return `#missing-ref(${str(n.target)})`;
    }
    case "html": {
      const v = n.value.trim();
      if (/^<br\s*\/?>$/i.test(v)) return `#linebreak()`;
      // Warn once per opening tag; closing tags and comments drop quietly.
      if (!/^<\/|^<!--/.test(v)) ctx.warnings.push(`HTML dropped: ${v.slice(0, 60)}`);
      return "";
    }
    default:
      if ("children" in n) return inline((n as { children: PhrasingContent[] }).children, ctx);
      if ("value" in n) return escapeMarkup(String((n as { value: unknown }).value));
      return "";
  }
}
