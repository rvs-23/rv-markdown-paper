/**
 * Draws ```mermaid blocks to SVG with mermaid-cli before generation. Diagram
 * front matter `title:` becomes the figure caption, not part of the drawing.
 */
import type { Root, RootContent, Code, Parent } from "mdast";
import { isMap, parseDocument, type Document } from "yaml";
import { isMermaid } from "../parse/fence.js";
import type { MermaidData } from "./data.js";

/**
 * Split the `title` out of Mermaid's own `---` front matter header. Any other
 * keys (such as `config`) stay behind as front matter for Mermaid to read.
 */
export function splitMermaidTitle(src: string): { title?: string; source: string } {
  const m = /^\s*---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(src);
  if (!m) return { source: src };
  let doc: Document;
  try {
    doc = parseDocument((m[1] ?? "").replace(/\r\n/g, "\n"));
    if (doc.errors.length) return { source: src };
  } catch {
    // Leave a malformed header in place; mermaid-cli reports it.
    return { source: src };
  }
  const t = doc.get("title");
  if (typeof t !== "string" && typeof t !== "number") return { source: src };
  doc.delete("title");
  const body = src.slice(m[0].length);
  const rest = isMap(doc.contents) && doc.contents.items.length ? doc.toString() : "";
  return { title: String(t), source: rest ? `---\n${rest.replace(/\n?$/, "\n")}---\n${body}` : body };
}

/** Every ```mermaid code block, including those inside embedded notes. */
export function mermaidBlocks(tree: Root): Code[] {
  const out: Code[] = [];
  const walk = (n: Root | RootContent): void => {
    if (n.type === "code" && isMermaid(n)) out.push(n);
    // Embedded notes carry their own tree; their diagrams are drawn too.
    const embedded = n.type === "embed" ? (n as { data?: { tree?: Root } }).data?.tree : undefined;
    if (embedded) walk(embedded);
    if ("children" in n) for (const k of (n as Parent).children as RootContent[]) walk(k);
  };
  walk(tree);
  return out;
}

/** Colours (hex) and fonts a diagram is drawn with; resolved per document from tokens. */
export interface MermaidLook {
  paper: string; p7: string; p11: string; p21: string;
  k0: string; k1: string; k2: string; k3: string; k4: string;
  acc: string; accText: string; cont: string; onCont: string;
  textFont: string; monoFont: string;
  /** Sizes in pt, already scaled for A5. */
  fontSize: number; labelSize: number; messageSize: number; memberSize: number;
  /** Stroke widths in pt; thick edges are `==>` links. */
  nodeStroke: number; edgeStroke: number; thickEdgeStroke: number; lifeline: number;
  maxRadius: number;
  /** How far the paper-coloured outline behind free-floating labels reaches past their glyphs, in SVG px. */
  haloPx: number;
  /** Arrowhead and relation-marker scale per diagram kind, relative to Mermaid's defaults. */
  markerScale: Record<string, number>;
  /** Width of the column the figure sits in, in mm. */
  columnWidth: number;
  /** Re-render a diagram with spacing × `tighten` when the column would scale its text below `floor` × design size. */
  fit: { floor: number; tighten: number };
  /** Per-diagram layout: lengths in mm, strokes in pt, dashes as multiples of their stroke; `…Px`/`…Pt` keys say their unit. */
  flowchart: {
    padding: number; nodeSpacing: number; rankSpacing: number; wrappingWidth: number; diagramPaddingPx: number; labelGapPt: number;
    /** How far a lifted edge label's box may overlap its line (Mermaid pads the box below the glyphs). */
    labelOverlapPx: number;
  };
  sequence: {
    actorWidth: number; actorHeight: number; actorMargin: number; boxMargin: number; boxTextMargin: number;
    noteMargin: number; messageMargin: number; diagramMarginPx: number;
    actorWeight: number; messageWeight: number; noteWeight: number; lifelineDash: number[]; replyDash: number[];
  };
  class: { padding: number; diagramPaddingPx: number; titleWeight: number };
  gantt: {
    width: number; barHeight: number; barGap: number; gridGap: number; leftPadding: number; rightPadding: number;
    cropTop: number; cropBottom: number; sectionWeight: number;
    /** Least space between two axis labels; closer labels are thinned out. */
    tickGapPt: number;
  };
  pie: {
    sliceStroke: number; textPosition: number; swatch: number; swatchGap: number; legendPitch: number;
    /** Slice colours after the accent, as look colour names. */
    palette: string[];
    /** Slices below this share of the whole print no value label; the legend still lists them. */
    labelMinPercent: number;
    /** The legend gap Mermaid reserves, which the swatch and gap replace. */
    legendGapPx: number;
  };
  timeline: { dot: number; periodGap: number; eventGap: number; cropTop: number; periodWeight: number; paddingPx: number };
  /** Leaf text box from its label's top, in em of the leaf size: ink top, first-line ink bottom, line pitch. */
  mindmap: { padding: number; rootWeight: number; leafGapPt: number; leafTopEm: number; leafBottomEm: number; leafLineEm: number };
  gitGraph: {
    laneStroke: number; dot: number; mergeInsetPt: number; diagramPaddingPx: number;
    /** Lane and branch-name colours (look colour names): the first lanes once, then the cycle. */
    lanes: string[]; laneCycle: string[]; labels: string[]; labelCycle: string[];
    /** Commits without an `id:` get a short stable id ("short") or print without one ("hide"). */
    autoIds: "short" | "hide";
  };
}

/** A drawn diagram: always its SVG; a PDF (base64) too when Chrome had to draw its text. */
export interface Drawing { svg: string; pdf?: string }

export type Renderer = (sources: string[], look: MermaidLook) => Promise<Array<Drawing | null>>;

/** Attach titles and SVGs to every Mermaid block. Without a renderer, blocks print as code. */
/**
 * Draws every Mermaid block and attaches the result. Diagrams inside a
 * `:::landscape` / `:::portrait` run are drawn for that page's column width.
 *
 * Args:
 *   render: The mermaid-cli renderer, or null to print every diagram as code.
 *   lookFor: The look for diagrams on pages of an orientation; undefined means
 *     the document's own.
 */
export async function prepareMermaid(tree: Root, render: Renderer | null, lookFor: (orient?: "portrait" | "landscape") => MermaidLook): Promise<void> {
  const groups = new Map<"portrait" | "landscape" | undefined, Code[]>();
  const walk = (n: Root | RootContent, orient?: "portrait" | "landscape"): void => {
    if (n.type === "code" && isMermaid(n)) groups.set(orient, [...(groups.get(orient) ?? []), n]);
    const embedded = n.type === "embed" ? (n as { data?: { tree?: Root } }).data?.tree : undefined;
    if (embedded) walk(embedded, orient);
    const name = n.type === "containerDirective" ? (n as unknown as { name: string }).name.toLowerCase() : "";
    const inner = name === "landscape" || name === "portrait" ? name : orient;
    if ("children" in n) for (const k of (n as Parent).children as RootContent[]) walk(k, inner);
  };
  walk(tree);
  for (const [orient, blocks] of groups) {
    const parts = blocks.map((b) => splitMermaidTitle(b.value));
    const drawn = render ? await render(parts.map((p) => p.source), lookFor(orient)) : parts.map(() => null);
    blocks.forEach((b, i) => {
      const d: MermaidData = { source: parts[i]!.source, title: parts[i]!.title, svg: drawn[i]?.svg, pdf: drawn[i]?.pdf };
      b.data = d as never;
    });
  }
}
