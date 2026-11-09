/**
 * Markdown → mdast with GFM, math, block directives and the Obsidian dialect.
 * Obsidian syntax is rewritten into a few custom nodes (callout, highlight, tag,
 * embed) so the generator only sees one vocabulary.
 */
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkDirective from "remark-directive";
import type { Root, RootContent, PhrasingContent, Paragraph, Text, Blockquote, Parent, Definition, Link, Image, ImageReference } from "mdast";

export interface CalloutNode extends Parent {
  type: "callout";
  kind: string;
  /** The type as written, e.g. "faq"; labels print it upper-cased. */
  written: string;
  title: PhrasingContent[] | null;
  fold: "" | "-" | "+";
  children: RootContent[];
}
export interface HighlightNode {
  type: "highlight";
  children: PhrasingContent[];
}
export interface TagNode {
  type: "tag";
  value: string;
}
export interface EmbedNode {
  type: "embed";
  /** Target as written: "img.png", "Note#Heading", "Note". */
  target: string;
  /** `|300` width in px for images; alias text otherwise. */
  size: number | null;
}

declare module "mdast" {
  interface RootContentMap {
    callout: CalloutNode;
    embed: EmbedNode;
  }
  interface PhrasingContentMap {
    highlight: HighlightNode;
    tag: TagNode;
    embed: EmbedNode;
  }
}

/**
 * Remove `%%comments%%`, trailing `^block-ids` and Pandoc-style `{#id .class}`
 * attributes (on headings, images and display maths, from older notes),
 * leaving code fences and code spans alone.
 */
export function preprocess(src: string): string {
  const out: string[] = [];
  let fence: string | null = null;
  let inComment = false;
  let inMath = false;
  // Indented code: starts after a blank line, outside a list, and runs until a
  // line indented less than four columns.
  let prevBlank = true;
  let inList = false;
  let indented = false;
  for (const line of src.split("\n")) {
    // Fences inside callouts and quotes start after `>` markers.
    const bare = line.replace(/^\s*(?:>\s?)*/, "");
    const f = /^\s*(`{3,}|~{3,})/.exec(bare);
    if (fence) {
      out.push(line);
      if (f && f[1]![0] === fence[0] && f[1]!.length >= fence.length && bare.trim() === f[1]) fence = null;
      continue;
    }
    if (f && !inComment) {
      fence = f[1]!;
      out.push(line);
      prevBlank = false;
      continue;
    }
    const blank = line.trim() === "";
    const deep = /^(?: {4}|\t| {0,3}\t)/.test(line);
    if (!inComment && !inMath) {
      if (indented && !blank && !deep) indented = false;
      else if (!indented && deep && !blank && prevBlank && !inList) indented = true;
      if (/^ {0,3}(?:[-*+]|\d{1,9}[.)])(?:\s|$)|^ {0,3}\[\^[^\]]+\]:/.test(line)) inList = true;
      else if (!blank && !deep && prevBlank) inList = false;
    }
    prevBlank = blank;
    if (indented) {
      out.push(line);
      continue;
    }
    // Strip comments outside code spans, possibly spanning lines.
    let res = "";
    let i = 0;
    while (i < line.length) {
      if (inComment) {
        const end = line.indexOf("%%", i);
        if (end < 0) { i = line.length; break; }
        inComment = false;
        i = end + 2;
        continue;
      }
      const tick = /`+/y;
      tick.lastIndex = i;
      const t = tick.exec(line);
      if (t) {
        const close = line.indexOf(t[0], i + t[0].length);
        const stop = close < 0 ? i + t[0].length : close + t[0].length;
        res += line.slice(i, stop);
        i = stop;
        continue;
      }
      if (line.startsWith("%%", i)) { inComment = true; i += 2; continue; }
      res += line[i];
      i++;
    }
    if (inComment && res.trim() === "" && line.trim() !== "") continue;
    // `::: name` → `:::name` (remark-directive needs no space).
    res = res.replace(/^(\s*:::)\s+([A-Za-z])/, "$1$2");
    // `$$` blocks are LaTeX: `x ^2` there is a superscript, not a block id.
    const dollars = (res.match(/\$\$/g) ?? []).length;
    if (!inMath && !dollars) res = res.replace(/\s+\^[A-Za-z0-9-]+\s*$/, "");
    if (dollars % 2) inMath = !inMath;
    if (/^\s*#{1,6}\s|\$\$/.test(res)) res = res.replace(/\s*\{[#.][^}]*\}\s*$/, "");
    res = res.replace(/(!\[[^\]]*\]\([^)]*\))\{[#.][^}]*\}/g, "$1");
    out.push(res);
  }
  return out.join("\n");
}

const CALLOUT_RE = /^\[!([A-Za-z-]+)\]([-+]?)[ \t]*/;

/** Split a paragraph's inline nodes at the first newline: [first line, rest]. */
function splitFirstLine(nodes: PhrasingContent[]): [PhrasingContent[], PhrasingContent[]] {
  const head: PhrasingContent[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    if (n.type === "text" && n.value.includes("\n")) {
      const k = n.value.indexOf("\n");
      const a = n.value.slice(0, k);
      const b = n.value.slice(k + 1);
      if (a) head.push({ type: "text", value: a });
      const rest = nodes.slice(i + 1);
      return [head, b ? [{ type: "text", value: b }, ...rest] : rest];
    }
    if (n.type === "break") return [head, nodes.slice(i + 1)];
    head.push(n);
  }
  return [head, []];
}

function toCallout(bq: Blockquote): CalloutNode | null {
  const first = bq.children[0];
  if (!first || first.type !== "paragraph") return null;
  const lead = first.children[0];
  if (!lead || lead.type !== "text") return null;
  const m = CALLOUT_RE.exec(lead.value);
  if (!m) return null;
  const rest: PhrasingContent[] = [{ ...lead, value: lead.value.slice(m[0].length) }, ...first.children.slice(1)];
  const [titleNodes, bodyNodes] = splitFirstLine(rest);
  const title = titleNodes.filter((n) => !(n.type === "text" && n.value.trim() === ""));
  const children: RootContent[] = [];
  if (bodyNodes.length) children.push({ type: "paragraph", children: bodyNodes } as Paragraph);
  children.push(...bq.children.slice(1));
  return {
    type: "callout",
    kind: m[1]!.toLowerCase(),
    written: m[1]!,
    title: title.length ? title : null,
    fold: m[2] as "" | "-" | "+",
    children,
  };
}

// `==mark==` like Obsidian: the markers can't touch whitespace on the inside.
const INLINE_RE = /!\[\[([^\]]+?)\]\]|\[\[([^\]]+?)\]\]|==([^=\s](?:(?:[^=\n]|=(?!=))*?[^=\s])?)==|(^|[\s(])#([\p{L}\p{N}_/-]*[\p{L}_/-][\p{L}\p{N}_/-]*)/gu;

function parseEmbedTarget(raw: string): EmbedNode {
  const [target, size] = raw.split("|");
  const n = size && /^\d+(x\d+)?$/.test(size.trim()) ? parseInt(size, 10) : null;
  return { type: "embed", target: (target ?? "").trim(), size: n };
}

/** Rewrite Obsidian inline syntax inside one text node. */
function splitText(value: string): PhrasingContent[] {
  const out: PhrasingContent[] = [];
  let last = 0;
  for (const m of value.matchAll(INLINE_RE)) {
    const start = m.index!;
    if (m[1] !== undefined) {
      if (start > last) out.push({ type: "text", value: value.slice(last, start) });
      out.push(parseEmbedTarget(m[1]));
    } else if (m[2] !== undefined) {
      if (start > last) out.push({ type: "text", value: value.slice(last, start) });
      const [target, alias] = m[2].split("|");
      const shown = alias ?? (target ?? "").replace(/#\^?/, " › ").replace(/^ › /, "");
      out.push({ type: "text", value: shown });
    } else if (m[3] !== undefined) {
      if (start > last) out.push({ type: "text", value: value.slice(last, start) });
      out.push({ type: "highlight", children: [{ type: "text", value: m[3] }] });
    } else {
      const pre = m[4] ?? "";
      const tagStart = start + pre.length;
      if (tagStart > last) out.push({ type: "text", value: value.slice(last, tagStart) });
      out.push({ type: "tag", value: m[5]! });
    }
    last = start + m[0].length;
  }
  if (last === 0) return [{ type: "text", value }];
  if (last < value.length) out.push({ type: "text", value: value.slice(last) });
  return out;
}

/** `==` can wrap formatted text (`==**x** y==`), which spans several nodes; join those here. */
function joinHighlights(nodes: PhrasingContent[]): PhrasingContent[] {
  const out: PhrasingContent[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    if (n.type === "text" && /(^|[^=])==$/.test(n.value) && nodes[i + 1] && nodes[i + 1]!.type !== "text") {
      const j = nodes.findIndex((x, k) => k > i + 1 && x.type === "text" && /^[^\s=]?[^=]*?\S==/.test(x.value));
      if (j > i + 1) {
        const close = (nodes[j] as Text).value.indexOf("==");
        const inner = (nodes[j] as Text).value.slice(0, close);
        const tail = (nodes[j] as Text).value.slice(close + 2);
        if (n.value.length > 2) out.push({ ...n, value: n.value.slice(0, -2) });
        out.push({ type: "highlight", children: [...nodes.slice(i + 1, j), ...(inner ? [{ type: "text", value: inner } as Text] : [])] });
        if (tail) out.push({ type: "text", value: tail });
        i = j;
        continue;
      }
    }
    out.push(n);
  }
  return out;
}

function walk(node: Parent): void {
  const kids = node.children as RootContent[];
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i]!;
    if (k.type === "blockquote") {
      const c = toCallout(k);
      if (c) {
        // The title is lifted out of the paragraph, so give it the inline rewrite here.
        if (c.title) {
          const fake = { type: "paragraph", children: c.title } as unknown as Parent;
          walk(fake);
          c.title = fake.children as PhrasingContent[];
        }
        kids[i] = c;
      }
    }
  }
  const out: RootContent[] = [];
  for (const k of kids) {
    if (k.type === "text") out.push(...(splitText(k.value) as RootContent[]));
    else out.push(k);
  }
  node.children = joinHighlights(out as PhrasingContent[]) as never;
  for (const k of node.children as RootContent[]) {
    if ("children" in k) walk(k as Parent);
  }
}

/**
 * Image alt text keeps its Markdown (code spans in captions), so it is re-read from
 * the source; it may also carry Obsidian's `|width` suffix: `![Caption|360](x.png)`.
 */
function imageWidths(node: Parent, src: string): void {
  for (const k of node.children as RootContent[]) {
    if (k.type === "image") {
      const start = k.position?.start.offset;
      const end = k.position?.end.offset;
      if (start !== undefined && end !== undefined) {
        const raw = /^!\[([\s\S]*)\]\(/.exec(src.slice(start, end));
        if (raw) k.alt = raw[1]!;
      }
      const m = /^(.*?)\|(\d+)(?:x\d+)?$/s.exec(k.alt ?? "");
      if (m) {
        k.alt = m[1]!.trim();
        (k.data ??= {} as never as typeof k.data);
        (k.data as Record<string, unknown>).width = parseInt(m[2]!, 10);
      }
    }
    if ("children" in k) imageWidths(k as Parent, src);
  }
}

export function parseMarkdown(body: string): Root {
  const src = preprocess(body);
  const tree = unified()
    .use(remarkParse)
    .use(remarkGfm, { singleTilde: false })
    .use(remarkMath)
    .use(remarkDirective)
    .parse(src) as Root;
  dollarsAsText(tree, src);
  displayMathParagraphs(tree, src);
  // Text and leaf directives (`:name`, `::name`) would eat ordinary text like `5:45`; restore their source.
  restoreTextDirectives(tree, src);
  resolveReferences(tree, src);
  walk(tree);
  imageWidths(tree, src);
  return tree;
}

/**
 * `[text][ref]` and `![alt][ref]` (full, collapsed and shortcut) become plain links
 * and images, using the note's `[ref]: url` definitions, so later stages see one form.
 */
function resolveReferences(tree: Root, src: string): void {
  const defs = new Map<string, Definition>();
  const collect = (n: Root | RootContent): void => {
    if (n.type === "definition" && !defs.has(n.identifier)) defs.set(n.identifier, n);
    if ("children" in n) for (const k of n.children as RootContent[]) collect(k);
  };
  collect(tree);
  if (!defs.size) return;
  const fix = (node: Parent): void => {
    node.children = (node.children as RootContent[]).map((k) => {
      if (k.type === "linkReference" || k.type === "imageReference") {
        const d = defs.get(k.identifier);
        if (d) {
          if (k.type === "linkReference") {
            const link: Link = { type: "link", url: d.url, title: d.title ?? null, children: k.children, position: k.position };
            fix(link as unknown as Parent);
            return link;
          }
          return { type: "image", url: d.url, title: d.title ?? null, alt: rawAlt(k, src), position: k.position } as Image;
        }
      }
      if ("children" in k) fix(k as Parent);
      return k;
    }) as never;
  };
  fix(tree);
}

/** An image reference's alt text as written, so `|360` and inline Markdown survive. */
function rawAlt(k: ImageReference, src: string): string {
  const start = k.position?.start.offset;
  const end = k.position?.end.offset;
  if (start === undefined || end === undefined) return k.alt ?? "";
  let raw = src.slice(start, end);
  if (k.referenceType === "full") raw = raw.slice(0, raw.lastIndexOf("["));
  else if (k.referenceType === "collapsed") raw = raw.slice(0, -2);
  return /^!\[([\s\S]*)\]$/.exec(raw)?.[1] ?? k.alt ?? "";
}

/** `$$x$$` written on one line parses as inline maths; alone in a paragraph it is display maths. */
function displayMathParagraphs(node: Parent, src: string): void {
  const kids = node.children as RootContent[];
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i]!;
    if (k.type === "paragraph" && k.children.length === 1 && k.children[0]!.type === "inlineMath") {
      const m = k.children[0]!;
      const start = m.position?.start.offset;
      if (start !== undefined && src.startsWith("$$", start)) kids[i] = { type: "math", value: m.value } as RootContent;
      continue;
    }
    if ("children" in k) displayMathParagraphs(k as Parent, src);
  }
}

/**
 * `$5 and $10` is money, not maths. Like Obsidian, inline maths can't open or close
 * on whitespace, and a closing `$` followed by a digit isn't one.
 */
function dollarsAsText(node: Parent, src: string): void {
  const kids = node.children as RootContent[];
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i]!;
    if (k.type === "inlineMath") {
      const a = k.position?.start.offset;
      const b = k.position?.end.offset;
      if (a === undefined || b === undefined || src.startsWith("$$", a)) continue;
      if (/^\s|\s$/.test(k.value) || /\d/.test(src[b] ?? "")) kids[i] = { type: "text", value: src.slice(a, b) } as Text;
      continue;
    }
    if ("children" in k) dollarsAsText(k as Parent, src);
  }
  mergeText(node);
}

function sourceOf(n: { position?: { start: { offset?: number }; end: { offset?: number } } }, src: string): string | null {
  const a = n.position?.start.offset;
  const b = n.position?.end.offset;
  return a === undefined || b === undefined ? null : src.slice(a, b);
}

function restoreTextDirectives(node: Parent, src: string): void {
  const kids = node.children as RootContent[];
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i] as RootContent & { name?: string };
    if (k.type === "textDirective" || k.type === "leafDirective") {
      const text: Text = { type: "text", value: sourceOf(k, src) ?? `:${k.name}` };
      kids[i] = (k.type === "leafDirective" ? { type: "paragraph", children: [text] } : text) as RootContent;
      continue;
    }
    if ("children" in k) restoreTextDirectives(k as Parent, src);
  }
  mergeText(node);
}

function mergeText(node: Parent): void {
  const kids = node.children as RootContent[];
  // Merge adjacent text nodes produced above.
  const merged: RootContent[] = [];
  for (const k of kids) {
    const prev = merged[merged.length - 1];
    if (k.type === "text" && prev?.type === "text") prev.value += k.value;
    else merged.push(k);
  }
  node.children = merged as never;
}
