/**
 * Mermaid config, CSS and SVG clean-up built from a MermaidLook. Pure functions,
 * so the design mapping can be tested without a browser.
 *
 * Typst draws one SVG px as 0.75 pt, so every pt and mm value from the design
 * converts to px here and the SVG embeds at its natural size.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { MermaidLook } from "./mermaid.js";
import { FONTS_DIR } from "../paths.js";

/** Families Typst can resolve from fonts/; anything else in an SVG is dropped. */
export const BUNDLED_FAMILIES = [
  "Google Sans Flex", "Google Sans Code", "Atkinson Hyperlegible Next", "Atkinson Hyperlegible Mono",
];

const round = (n: number): number => Math.round(n * 1000) / 1000;
export const pt = (v: number): number => round((v * 96) / 72);
export const mm = (v: number): number => round((v * 96) / 25.4);

/**
 * Pie and timeline lay out on fixed pixel grids (a 450 px pie, 200 px columns)
 * far larger than the design. Their SVGs are shrunk by these factors and their
 * text is pre-enlarged by the inverse, so text still lands at design size.
 */
export const SHRINK: Record<string, number> = { pie: 0.45, timeline: 0.55 };

/** Mermaid's git graph has this many lane colours before it wraps. */
const GIT_LANES = 8;
/** Mermaid colours at most this many pie slices from theme variables. */
const PIE_SLICES = 12;

/** Gantt's bottom axis sits a fixed 50 px above the SVG's foot; padding this much keeps it below the bars. */
const GANTT_TOP = 50;

const q = (family: string): string => `'${family}'`;

/** How often each layout rewrite matched, so a Mermaid upgrade that changes the markup they match shows up in tests. */
export const rewriteHits = new Map<string, number>();
const hit = (name: string): void => void rewriteHits.set(name, (rewriteHits.get(name) ?? 0) + 1);

/**
 * Colour for slot `i` of a cycling palette: the accent sits at its design slot
 * once, and later turns of the cycle use only the non-accent colours.
 */
function cycle(i: number, head: string[], rest: string[]): string {
  return i < head.length ? head[i]! : rest[(i - head.length) % rest.length]!;
}

/** A look colour by token name (k0, p21, acc, …). */
const named = (look: MermaidLook, name: string): string => ((look as unknown as Record<string, unknown>)[name] as string | undefined) ?? name;

/** Distance between two `#rrggbb` colours in sRGB units. */
function distance(a: string, b: string): number {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16);
  return Math.hypot(...[0, 1, 2].map((i) => ch(a, i) - ch(b, i)));
}

/** Whether two colours would print as the same swatch (hue counts: a blue accent isn't a grey). */
const alike = (a: string, b: string, apart = 24): boolean => distance(a, b) < apart;

/** Indices of `cycle` whose colour doesn't print like the accent (all of them if none would be left). */
function besideAccent(look: MermaidLook, colours: string[]): number[] {
  const keep = colours.flatMap((c, i) => (alike(c, look.acc) ? [] : [i]));
  return keep.length ? keep : colours.map((_, i) => i);
}

/**
 * Git lanes after the first ones as [lane, branch-name] pairs: the cycle less
 * an accent look-alike, which k3 replaces in place so the cycle keeps its
 * length and branches don't fall back onto main's colour sooner.
 */
function gitCycle(look: MermaidLook): Array<[string, string]> {
  const g = look.gitGraph;
  const pairs = g.laneCycle.map((n, i): [string, string] => [named(look, n), named(look, g.labelCycle[i]!)]);
  const spare = !alike(look.k3, look.acc) && !pairs.some((p) => alike(p[0], look.k3));
  const swapped = pairs.map((p): [string, string] => (spare && alike(p[0], look.acc) ? [look.k3, look.k3] : p));
  return besideAccent(look, swapped.map((p) => p[0])).map((k) => swapped[k]!);
}

/** The colour of git lane `i`: main in k1, the first branch in the accent. */
function gitLane(look: MermaidLook, i: number): string {
  return cycle(i, look.gitGraph.lanes.map((n) => named(look, n)), gitCycle(look).map((p) => p[0]));
}
/** The branch-name colour for git lane `i`, matching gitLane. */
function gitLabel(look: MermaidLook, i: number): string {
  return cycle(i, look.gitGraph.labels.map((n) => named(look, n)), gitCycle(look).map((p) => p[1]));
}

/** `a` and `b` mixed `t` of the way from a to b, in sRGB. */
function mix(a: string, b: string, t: number): string {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16);
  return "#" + [0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t).toString(16).padStart(2, "0")).join("").toUpperCase();
}

/**
 * Slice colours after the accent: the design's palette (less any accent
 * look-alike), then more ink and paper tones and the midpoints between
 * neighbouring tones, each only if it stands apart from every colour already
 * in, so pies with many slices don't repeat a swatch.
 */
function pieTones(look: MermaidLook): string[] {
  const all = look.pie.palette.map((n) => named(look, n));
  const out = besideAccent(look, all).map((k) => all[k]!);
  const byTone = [...out, look.paper].sort((a, b) => luminance(a) - luminance(b));
  const more = [look.k3, look.k0, ...byTone.slice(1).map((c, i) => mix(byTone[i]!, c, 0.5))];
  for (const c of more) if (!alike(c, look.acc) && !alike(c, look.paper, 32) && !out.some((o) => alike(o, c, 32))) out.push(c);
  return out;
}

/** Dash pattern in px from a stroke width in px and multiples of it. */
const dash = (stroke: number, pattern: number[]): string => pattern.map((n) => round(stroke * n)).join(" ");

/** The design's pt sizes for one look, scaled with the document's type scale, in px. */
function sizes(look: MermaidLook) {
  return {
    text: pt(look.fontSize),
    label: pt(look.labelSize),
    small: pt(look.messageSize),
    member: pt(look.memberSize),
    node: pt(look.nodeStroke),
    edge: pt(look.edgeStroke),
    hair: pt(look.lifeline),
  };
}

/** Styles theme variables can't reach: stroke widths, dashes, weights, mono roles, the accent class. */
export function mermaidCss(look: MermaidLook): string {
  const z = sizes(look);
  const text = q(look.textFont);
  const mono = q(look.monoFont);
  const tl = SHRINK.timeline!;
  const lifeline = dash(z.hair, look.sequence.lifelineDash);
  const reply = dash(z.edge, look.sequence.replyDash);
  const shapes = (sel: string) => ["rect", "polygon", "circle", "ellipse", "path"].map((s) => `${sel} ${s}`).join(",");
  return [
    `text,tspan{font-family:${text};}`,
    // Flowchart: p7 nodes with k4 rules; `:::accent` swaps the rule for acc.
    `${shapes(".node")}{fill:${look.p7};stroke:${look.k4};stroke-width:${z.node}px;}`,
    `${shapes(".node.accent")}{stroke:${look.acc};}`,
    `.node text{fill:${look.k0};}`,
    `.flowchart-link{stroke:${look.k3};stroke-width:${z.edge}px;}`,
    `.flowchart-link.edge-thickness-thick{stroke-width:${pt(look.thickEdgeStroke)}px;}`,
    // Scoped by diagram: ER markers are open crow's feet and rings, not filled heads.
    `.marker.flowchart-v2,.marker.class,.arrowMarkerPath{fill:${look.k3};stroke:${look.k3};}`,
    `.edgeLabel text,.edgeLabel tspan{font-family:${mono};font-size:${z.label}px;fill:${look.k3};}`,
    // State and ER draw a half-transparent box behind edge labels; a solid one reads.
    `.edgeLabel rect,.edgeLabel .label rect{fill:${look.paper};opacity:1;}`,
    `.cluster rect{fill:${look.paper};stroke:${look.k4};stroke-width:${z.node}px;}`,
    // Titles are lifted out of their cluster (raiseClusterLabels), so they're styled on their own.
    `.cluster-label text,.cluster-label tspan{fill:${look.k0};}`,
    // Sequence: actors as nodes, hairline dashed lifelines, dashed replies, cont notes.
    `rect.actor{stroke-width:${z.node}px;}`,
    `text.actor,text.actor tspan{fill:${look.k0};}`,
    `.actor-line{stroke:${look.k4};stroke-width:${z.hair}px;stroke-dasharray:${lifeline};}`,
    `.messageLine0{stroke:${look.k3};stroke-width:${z.edge}px;}`,
    `.messageLine1{stroke:${look.k3};stroke-width:${z.edge}px;stroke-dasharray:${reply};}`,
    `.messageText{fill:${look.k1};stroke:none;}`,
    `marker path{fill:${look.k3};stroke:${look.k3};}`,
    `.marker.er path{fill:none;stroke:${look.k3};}`,
    `.marker.er circle{fill:${look.paper};stroke:${look.k3};}`,
    `.note{stroke-width:${z.node}px;}`,
    `.activation0,.activation1,.activation2{fill:${look.p11};stroke:${look.k4};stroke-width:${z.node}px;}`,
    `.labelBox{fill:${look.p7};stroke:${look.k4};stroke-width:${z.node}px;}`,
    `.labelText,.labelText tspan,.loopText,.loopText tspan{fill:${look.k1};font-family:${mono};font-size:${z.label}px;}`,
    `.loopLine{stroke:${look.k4};stroke-width:${z.hair}px;}`,
    // Class: title at 500, members mono, k4 dividers, k3 relations; relation labels plain text.
    `.classTitle,.classTitle text,.label-group text{font-weight:${look.class.titleWeight};}`,
    `.members-group text,.methods-group text,.members-group tspan,.methods-group tspan{font-family:${mono};font-size:${z.member}px;}`,
    `.divider{stroke:${look.k4};stroke-width:${z.node}px;}`,
    `.relation{stroke:${look.k3};stroke-width:${z.edge}px;}`,
    `.marker.aggregation path,.marker.extension path{fill:${look.paper};}`,
    `.edgeTerminals text,.edgeTerminals tspan{font-family:${mono};font-size:${z.member}px;fill:${look.k3};}`,
    // Gantt: p21 grid, mono axis, done p21 / open k4 / active cont+acc / crit acc.
    `.grid .tick line{stroke:${look.p21};stroke-width:${z.hair}px;opacity:1;}`,
    `.grid path{stroke-width:0;}`,
    `.grid .tick text{font-family:${mono};font-size:${z.label}px;fill:${look.k3};}`,
    `.sectionTitle{font-size:${z.label}px;font-weight:${look.gantt.sectionWeight};fill:${look.k2};}`,
    `.section{stroke:none;opacity:1;}`,
    `.task{stroke-width:${z.node}px;}`,
    `.taskText,.taskTextOutsideRight,.taskTextOutsideLeft{font-size:${z.small}px;}`,
    `.taskTextOutsideRight,.taskTextOutsideLeft,.taskTextOutside0,.taskTextOutside1,.taskTextOutside2,.taskTextOutside3{fill:${look.k0};}`,
    // Open bars are k4; the label takes whichever of k1 and paper reads on it.
    `.taskText0,.taskText1,.taskText2,.taskText3{fill:${labelColourOn(look.k4, look)};}`,
    `.activeText0,.activeText1,.activeText2,.activeText3{fill:${look.onCont};}`,
    `.critText0,.critText1,.critText2,.critText3,.doneCritText0,.doneCritText1,.doneCritText2,.doneCritText3{fill:${look.paper};}`,
    // Pie (drawn large, then shrunk): paper hairlines between slices, mono values.
    `.pieOuterCircle{stroke:none;}`,
    `.slice{font-family:${mono};fill:${look.paper};}`,
    `.legend text{fill:${look.k0};}`,
    // Timeline (drawn large, then shrunk): no boxes, mono periods at 500, k2 events on a k3 axis.
    `.timeline-node path{fill:none;stroke:none;}`,
    `.timeline-node line{stroke:none;}`,
    `.taskWrapper text,.taskWrapper tspan{font-family:${mono};font-weight:${look.timeline.periodWeight};font-size:${round(z.small / tl)}px;fill:${look.k0};}`,
    `.eventWrapper text,.eventWrapper tspan{font-size:${round(z.small / tl)}px;fill:${look.k2};}`,
    `.lineWrapper line{stroke:${look.k3};stroke-width:${round(z.edge / tl)}px;stroke-dasharray:none;}`,
    // Mindmap: square nodes, root p11 with acc rule, branches p7/k4, leaves plain k2 text, k3 connectors.
    `.mindmap-node line{stroke:none;}`,
    `${shapes(".section-root")}{fill:${look.p11};stroke:${look.acc};stroke-width:${z.node}px;}`,
    `.section-root text{fill:${look.k0};font-weight:${look.mindmap.rootWeight};}`,
    `${shapes(".mindmap-node.leaf")}{fill:none;stroke:none;}`,
    `.mindmap-node.leaf text{fill:${look.k2};font-size:${z.small}px;}`,
    `.edge{stroke:${look.k3};stroke-width:${z.edge}px;}`,
    // Git graph: 1 pt lanes, small dots, lane-coloured mono branch names, mono ids.
    `.arrow{stroke-width:${pt(look.gitGraph.laneStroke)}px;}`,
    `.branch{stroke:none;}`,
    `.branchLabelBkg{fill:none;stroke:none;}`,
    `.branchLabel text,.branchLabel tspan{font-family:${mono};font-size:${z.member}px;}`,
    // Mermaid fills the label group; its text needs the lane colour too.
    ...Array.from({ length: GIT_LANES }, (_, i) => `.branch-label${i} text,.branch-label${i} tspan{fill:${gitLabel(look, i)};}`),
    `.commit-label{font-family:${mono};font-size:${z.label}px;fill:${look.k3};}`,
    // Branch lines leave a commit straight down through its id; a paper box under the id breaks them there.
    `.commit-label-bkg{fill:${look.paper};stroke:none;opacity:1;}`,
  ].join("");
}

/** The full Mermaid config for one look: `base` theme, variables from the palette, per-diagram layout. */
export function mermaidConfig(look: MermaidLook): Record<string, unknown> {
  const z = sizes(look);
  const text = q(look.textFont);
  const scale: Record<string, string> = {};
  const tones = pieTones(look);
  for (let i = 0; i < PIE_SLICES; i++) {
    scale[`cScale${i}`] = look.p7;
    scale[`cScaleLabel${i}`] = look.k0;
    scale[`cScalePeer${i}`] = look.k4;
    scale[`cScaleInv${i}`] = look.k4;
    // Largest slice first: Mermaid sorts slices by value before colouring.
    scale[`pie${i + 1}`] = cycle(i, [look.acc], tones);
  }
  for (let i = 0; i < GIT_LANES; i++) {
    scale[`git${i}`] = gitLane(look, i);
    scale[`gitBranchLabel${i}`] = gitLabel(look, i);
    scale[`gitInv${i}`] = look.paper;
  }
  const pie = SHRINK.pie!;
  const { flowchart: fc, sequence: sq, gantt: gt } = look;

  return {
    theme: "base",
    look: "classic",
    htmlLabels: false,
    securityLevel: "strict",
    // Keys a diagram's `%%{init}%%` or front matter `config` may not override: the
    // design, stable ids, SVG text labels, and no external content.
    secure: [
      "secure", "securityLevel", "startOnLoad", "maxTextSize", "suppressErrorRendering", "maxEdges",
      "theme", "themeCSS", "themeVariables", "fontFamily", "deterministicIds", "deterministicIDSeed", "htmlLabels", "look",
    ],
    deterministicIds: true,
    deterministicIDSeed: "mdpdf",
    // Seeds the rough.js stroke paths some shapes use even in the classic look.
    handDrawnSeed: 1,
    logLevel: 5,
    fontFamily: text,
    fontSize: z.text,
    themeVariables: {
      darkMode: false,
      background: look.paper,
      fontFamily: text,
      fontSize: `${z.text}px`,
      primaryColor: look.p7,
      primaryBorderColor: look.k4,
      primaryTextColor: look.k0,
      secondaryColor: look.p7,
      secondaryBorderColor: look.k4,
      secondaryTextColor: look.k0,
      tertiaryColor: look.paper,
      tertiaryBorderColor: look.k4,
      tertiaryTextColor: look.k0,
      mainBkg: look.p7,
      nodeBorder: look.k4,
      nodeTextColor: look.k0,
      textColor: look.k0,
      titleColor: look.k0,
      lineColor: look.k3,
      arrowheadColor: look.k3,
      edgeLabelBackground: look.paper,
      clusterBkg: look.paper,
      clusterBorder: look.k4,
      actorBkg: look.p7,
      actorBorder: look.k4,
      actorTextColor: look.k0,
      actorLineColor: look.k4,
      signalColor: look.k3,
      signalTextColor: look.k1,
      labelBoxBkgColor: look.p7,
      labelBoxBorderColor: look.k4,
      labelTextColor: look.k1,
      loopTextColor: look.k1,
      noteBkgColor: look.cont,
      noteBorderColor: look.cont,
      noteTextColor: look.onCont,
      activationBkgColor: look.p11,
      activationBorderColor: look.k4,
      sequenceNumberColor: look.paper,
      classText: look.k0,
      sectionBkgColor: look.p7,
      sectionBkgColor2: look.p7,
      altSectionBkgColor: look.paper,
      excludeBkgColor: look.paper,
      taskBkgColor: look.k4,
      taskBorderColor: look.k4,
      taskTextColor: look.paper,
      taskTextLightColor: look.paper,
      taskTextDarkColor: look.k0,
      taskTextOutsideColor: look.k0,
      taskTextClickableColor: look.k0,
      activeTaskBkgColor: look.cont,
      activeTaskBorderColor: look.acc,
      doneTaskBkgColor: look.p21,
      doneTaskBorderColor: look.p21,
      critBkgColor: look.acc,
      critBorderColor: look.acc,
      gridColor: look.p21,
      todayLineColor: "transparent",
      pieStrokeColor: look.paper,
      pieStrokeWidth: `${round(pt(look.pie.sliceStroke) / pie)}px`,
      pieOuterStrokeWidth: "0px",
      pieOuterStrokeColor: look.paper,
      pieOpacity: "1",
      pieTitleTextSize: `${round(z.text / pie)}px`,
      pieTitleTextColor: look.k0,
      pieSectionTextSize: `${round(z.label / pie)}px`,
      pieSectionTextColor: look.paper,
      pieLegendTextSize: `${round(z.text / pie)}px`,
      pieLegendTextColor: look.k0,
      commitLabelColor: look.k3,
      commitLabelBackground: look.paper,
      commitLabelFontSize: `${z.label}px`,
      tagLabelColor: look.k0,
      tagLabelBackground: look.p7,
      tagLabelBorder: look.k4,
      tagLabelFontSize: `${z.label}px`,
      ...scale,
    },
    themeCSS: mermaidCss(look),
    flowchart: {
      htmlLabels: false,
      useMaxWidth: false,
      curve: "basis",
      padding: mm(fc.padding),
      nodeSpacing: mm(fc.nodeSpacing),
      rankSpacing: mm(fc.rankSpacing),
      diagramPadding: fc.diagramPaddingPx,
      wrappingWidth: mm(fc.wrappingWidth),
      // Mermaid 12 widens every short label to 120 px by default; nodes fit their text.
      minNodeWidth: 0,
      // Mermaid 12 lays graphs out with ELK by default, which spreads them wider; the
      // sizes and rewrites here are tuned for Dagre. Set per diagram: a global layout
      // would also turn the radial mindmap into a flat tree.
      layout: "dagre",
    },
    sequence: {
      useMaxWidth: false,
      mirrorActors: false,
      diagramMarginX: sq.diagramMarginPx,
      diagramMarginY: sq.diagramMarginPx,
      width: mm(sq.actorWidth),
      height: mm(sq.actorHeight),
      actorMargin: mm(sq.actorMargin),
      boxMargin: mm(sq.boxMargin),
      boxTextMargin: mm(sq.boxTextMargin),
      noteMargin: mm(sq.noteMargin),
      messageMargin: mm(sq.messageMargin),
      bottomMarginAdj: 0,
      actorFontFamily: text,
      actorFontSize: z.text,
      actorFontWeight: sq.actorWeight,
      messageFontFamily: text,
      messageFontSize: z.small,
      messageFontWeight: sq.messageWeight,
      noteFontFamily: text,
      noteFontSize: z.small,
      noteFontWeight: sq.noteWeight,
    },
    class: { useMaxWidth: false, htmlLabels: false, padding: mm(look.class.padding), diagramPadding: look.class.diagramPaddingPx, layout: "dagre" },
    gantt: {
      useMaxWidth: false,
      // Laid out at the column's width when that is narrower, rather than drawn wide and shrunk.
      useWidth: mm(Math.min(gt.width, look.columnWidth)),
      barHeight: mm(gt.barHeight),
      barGap: mm(gt.barGap),
      topPadding: GANTT_TOP,
      gridLineStartPadding: GANTT_TOP - mm(gt.gridGap),
      leftPadding: mm(gt.leftPadding),
      rightPadding: mm(gt.rightPadding),
      fontSize: z.small,
      sectionFontSize: z.label,
      fontFamily: text,
      numberSectionStyles: 2,
      axisFormat: "%-d %b",
    },
    pie: { useMaxWidth: false, textPosition: look.pie.textPosition },
    timeline: { useMaxWidth: false, disableMulticolor: true, padding: look.timeline.paddingPx, leftMargin: 0 },
    mindmap: { useMaxWidth: false, padding: mm(look.mindmap.padding) },
    gitGraph: {
      useMaxWidth: false, showCommitLabel: true, mainBranchName: "main", rotateCommitLabel: false,
      diagramPadding: look.gitGraph.diagramPaddingPx,
    },
    journey: { useMaxWidth: false },
    er: { useMaxWidth: false, fontSize: z.text },
    state: { useMaxWidth: false },
    requirement: { useMaxWidth: false },
  };
}

/** Keep only families Typst has; a list with none of them becomes the text family. */
function families(list: string, look: MermaidLook): string[] {
  const keep = list.split(",").map((f) => f.trim().replace(/^['"]|['"]$/g, "")).filter((f) => BUNDLED_FAMILIES.includes(f));
  return keep.length ? [...new Set(keep)] : [look.textFont];
}

/** Rewrite every `font-family` declaration in a CSS string to bundled families. */
function fontDecls(css: string, look: MermaidLook): string {
  return css.replace(/font-family\s*:\s*([^;}]+)/g, (_, v: string) => `font-family:${families(v, look).map(q).join(",")}`);
}

const num = (s: string | undefined): number => parseFloat(s ?? "");
const attr = (tag: string, name: string): string | undefined => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
const setAttr = (tag: string, name: string, v: string | number): string =>
  attr(tag, name) === undefined ? tag.replace(/\s*\/?>$/, (end) => ` ${name}="${v}"${end}`) : tag.replace(new RegExp(`(\\s${name}=")[^"]*"`), `$1${v}"`);

/** Shrink markers about their reference point; a viewBox keeps the content scaling with the box. */
function scaleMarkers(svg: string, f: number): string {
  return svg.replace(/<marker\b[^>]*>/g, (tag) => {
    const w = num(attr(tag, "markerWidth"));
    const h = num(attr(tag, "markerHeight"));
    if (!(w > 0 && h > 0)) return tag;
    let t = attr(tag, "viewBox") === undefined ? setAttr(tag, "viewBox", `0 0 ${w} ${h}`) : tag;
    t = setAttr(t, "markerWidth", round(w * f));
    return setAttr(t, "markerHeight", round(h * f));
  });
}

/**
 * Class relations end short of the box by their marker's length, and the marker
 * fills that gap back to the box. A shrunk marker no longer reaches, so the
 * line is lengthened by what the marker lost: it still meets the marker, and
 * the marker meets the box.
 */
function reachMarkers(svg: string, f: number, stroke: number): string {
  const lost = new Map<string, number>();
  for (const m of svg.matchAll(/(<marker\b[^>]*>)([\s\S]*?)<\/marker>/g)) {
    const id = attr(m[1]!, "id");
    const ref = num(attr(m[1]!, "refX"));
    if (!id || !Number.isFinite(ref)) continue;
    const xs = [...m[2]!.matchAll(/(?:\sd|points)="([^"]*)"/g)].flatMap((d) => [...d[1]!.matchAll(/(-?[\d.]+)[ ,]+-?[\d.]+/g)].map((p) => num(p[1])));
    if (!xs.length) continue;
    const unit = attr(m[1]!, "markerUnits") === "userSpaceOnUse" ? 1 : stroke;
    lost.set(id, Math.max(...xs.map((x) => Math.abs(x - ref))) * (1 - f) * unit);
  }
  const pairs = (d: string) => [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((p) => ({ x: num(p[1]), y: num(p[2]), at: p.index!, len: p[0].length }));
  // Move point `a` away from `b` by `by`.
  const away = (a: { x: number; y: number }, b: { x: number; y: number }, by: number): string => {
    const len = Math.hypot(a.x - b.x, a.y - b.y);
    return `${round(a.x + ((a.x - b.x) / len) * by)},${round(a.y + ((a.y - b.y) / len) * by)}`;
  };
  return svg.replace(/<path\b[^>]*marker-(?:start|end)="url\(#[^)]+\)"[^>]*>/g, (tag) => {
    let d = attr(tag, "d");
    if (!d || !/^M[-\d.]+,[-\d.]+[LC]/.test(d)) return tag;
    const start = lost.get(/marker-start="url\(#([^)]+)\)"/.exec(tag)?.[1] ?? "");
    const end = lost.get(/marker-end="url\(#([^)]+)\)"/.exec(tag)?.[1] ?? "");
    let p = pairs(d);
    if (end && p.length > 1) {
      const last = p[p.length - 1]!;
      const prev = [...p].reverse().find((q) => Math.hypot(q.x - last.x, q.y - last.y) > 0.01);
      if (prev) d = d.slice(0, last.at) + away(last, prev, end) + d.slice(last.at + last.len);
    }
    p = pairs(d);
    if (start && p.length > 1) {
      const first = p[0]!;
      const next = p.find((q) => Math.hypot(q.x - first.x, q.y - first.y) > 0.01);
      if (next) d = d.slice(0, first.at) + away(first, next, start) + d.slice(first.at + first.len);
    }
    return setAttr(tag, "d", d);
  });
}

/**
 * Join neighbouring word tspans that carry the same attributes. Mermaid puts
 * each word of a label in its own tspan, and Typst's SVG text panics on a
 * complex-script label split that way.
 */
function mergeTspans(svg: string): string {
  return svg.replace(/(?:<tspan\b[^>]*class="text-inner-tspan"[^>]*>[^<]*<\/tspan>){2,}/g, (run) => {
    let out = "";
    let open = "";
    let text = "";
    for (const [, o, t] of run.matchAll(/(<tspan\b[^>]*>)([^<]*)<\/tspan>/g)) {
      if (o === open) text += t;
      else {
        if (open) out += `${open}${text}</tspan>`;
        [open, text] = [o!, t!];
      }
    }
    return `${out}${open}${text}</tspan>`;
  });
}

/**
 * Move edge labels off the line, as the design draws them: above a horizontal
 * run, beside a vertical one, with no background box.
 */
function liftEdgeLabels(svg: string, look: MermaidLook): string {
  const points = new Map<string, Array<{ x: number; y: number }>>();
  for (const m of svg.matchAll(/<path\b[^>]*>/g)) {
    const id = attr(m[0], "data-id");
    const data = attr(m[0], "data-points");
    if (!id || !data) continue;
    try {
      points.set(id, JSON.parse(Buffer.from(data, "base64").toString("utf8")));
    } catch {
      // geometry we can't read: leave this label where Mermaid put it
    }
  }
  const gap = pt(look.flowchart.labelGapPt);
  const re = /(<g class="edgeLabel" transform="translate\(([-\d.]+), ([-\d.]+)\)"><g class="label" data-id="([^"]+)" transform="translate\()([-\d.]+), ([-\d.]+)(\)"><g>)(<rect class="background"[^>]*\/>)/g;
  return svg.replace(re, (all: string, a: string, cx: string, cy: string, id: string, _tx: string, ty: string, b: string, rect: string) => {
    const pts = points.get(id);
    const w = num(attr(rect, "width"));
    const h = num(attr(rect, "height"));
    if (!pts || pts.length < 2 || !(w > 0)) return all;
    const x = num(cx);
    const y = num(cy);
    // The segment nearest the label decides which side it moves to.
    let best = { d: Infinity, dx: 1, dy: 0 };
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1]!;
      const r = pts[i]!;
      const d = Math.hypot((p.x + r.x) / 2 - x, (p.y + r.y) / 2 - y);
      if (d < best.d) best = { d, dx: r.x - p.x, dy: r.y - p.y };
    }
    const ry = num(attr(rect, "y"));
    const rx = num(attr(rect, "x"));
    // Mermaid's label box carries padding under the glyphs; let that overlap the line.
    const [nx, ny] = Math.abs(best.dx) >= Math.abs(best.dy)
      ? [0, -gap - (ry + h) + look.flowchart.labelOverlapPx]
      : [gap - rx, num(ty)];
    hit("liftEdgeLabels");
    return `${a}${round(nx)}, ${round(ny)}${b}`;
  });
}

/** Square every rounded corner: a quadratic corner becomes two lines through its control point. */
function squareCorners(d: string): string {
  return d.replace(/q\s*(-?[\d.]+)[\s,]+(-?[\d.]+)[\s,]+(-?[\d.]+)[\s,]+(-?[\d.]+)/g, (_, a: string, b: string, c: string, e: string) =>
    `l${a},${b} l${round(num(c) - num(a))},${round(num(e) - num(b))}`);
}

/** An axis-aligned box by centre and half sizes; `round` boxes are circles of radius hw. */
interface Box { x: number; y: number; hw: number; hh: number; round?: boolean }

/** Where the ray from `b`'s centre towards (tx, ty) leaves `b`. */
function exitPoint(b: Box, tx: number, ty: number): [number, number] {
  const dx = tx - b.x;
  const dy = ty - b.y;
  const len = Math.hypot(dx, dy);
  if (b.round) return len ? [b.x + (dx / len) * b.hw, b.y + (dy / len) * b.hw] : [b.x, b.y];
  const t = Math.min(dx ? b.hw / Math.abs(dx) : Infinity, dy ? b.hh / Math.abs(dy) : Infinity);
  return Number.isFinite(t) ? [b.x + dx * t, b.y + dy * t] : [b.x, b.y];
}

/** Half sizes of a path's bounds, for paths made only of absolute or relative M/L/H/V/Z; null otherwise. */
function pathHalf(d: string): [number, number] | null {
  // Mermaid breaks the path data with `&#10;` entities.
  const tokens = d.replace(/&#?\w+;/g, " ").match(/[a-zA-Z]|-?[\d.]+(?:e-?\d+)?/g) ?? [];
  let x = 0;
  let y = 0;
  let cmd = "";
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < tokens.length; ) {
    if (/[a-zA-Z]/.test(tokens[i]!)) cmd = tokens[i++]!;
    const n = () => num(tokens[i++]);
    switch (cmd) {
      case "M": case "L": x = n(); y = n(); break;
      case "m": case "l": x += n(); y += n(); break;
      case "H": x = n(); break;
      case "h": x += n(); break;
      case "V": y = n(); break;
      case "v": y += n(); break;
      case "Z": case "z": continue;
      default: return null;
    }
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    xs.push(x);
    ys.push(y);
  }
  if (!xs.length) return null;
  // Mermaid draws node shapes centred on the node's origin.
  return [Math.max(...xs.map(Math.abs)), Math.max(...ys.map(Math.abs))];
}

/**
 * Mindmap: square nodes, centred labels, and leaves (nodes two or more levels
 * down with no children) as plain text. Connectors are redrawn straight, from the parent's box to the
 * child's box, or to a small gap short of a leaf's text, since Mermaid aims
 * them at the leaf's invisible box and leaves curved tails beside the text.
 */
function fixMindmap(svg: string, look: MermaidLook): string {
  const depth = new Map<string, number>([["0", 0]]);
  const edges = [...svg.matchAll(/data-id="edge_(\d+)_(\d+)"/g)].map((m) => [m[1]!, m[2]!] as const);
  for (let changed = true; changed; ) {
    changed = false;
    for (const [p, c] of edges) {
      if (depth.has(p) && !depth.has(c)) {
        depth.set(c, depth.get(p)! + 1);
        changed = true;
      }
    }
  }
  const parents = new Set(edges.map(([p]) => p));
  const z = sizes(look);
  const gap = pt(look.mindmap.leafGapPt);
  const boxes = new Map<string, Box>();
  const ink: Box[] = [];
  let measured = true;
  let out = svg
    .replace(/<path\b[^>]*class="node-bkg[^>]*>/g, (tag) => tag.replace(/\sd="([^"]*)"/, (_, d: string) => ` d="${squareCorners(d)}"`))
    .replace(/(<g class="node mindmap-node[^"]*)("[^>]*id="[^"]*node_(\d+)"[^>]*>)/g, (all, cls: string, rest: string, n: string, at: number, whole: string) => {
      hit("mindmap");
      const leaf = (depth.get(n) ?? 0) >= 2 && !parents.has(n);
      const t = /transform="translate\(([-\d.]+), ([-\d.]+)\)"/.exec(rest);
      const group = groupAt(whole, at);
      const label = /<g class="label"[^>]*transform="translate\(([-\d.]+), ([-\d.]+)\)"/.exec(group);
      if (!t || !label) {
        measured = false;
        return leaf ? `${cls} leaf${rest}` : all;
      }
      const [x, y] = [num(t[1]), num(t[2])];
      if (leaf) {
        // Mermaid measured the label at node size and placed it from its left edge; leaves print smaller and centred.
        const rows = (group.match(/text-outer-tspan row/g) ?? []).length || 1;
        const hw = (-num(label[1]) * z.small) / z.text;
        // The first baseline sits 1 em below the label's top; glyphs reach about 0.75 em above it and 0.22 em below.
        const mm2 = look.mindmap;
        const top = num(label[2]) + z.small * mm2.leafTopEm;
        const bottom = num(label[2]) + z.small * (mm2.leafBottomEm + mm2.leafLineEm * (rows - 1));
        const text: Box = { x, y: y + (top + bottom) / 2, hw, hh: (bottom - top) / 2 };
        ink.push(text);
        boxes.set(n, { ...text, hw: hw + gap, hh: text.hh + gap });
        return `${cls} leaf${rest}`;
      }
      const rect = /<rect class="basic label-container"[^>]*>/.exec(group)?.[0];
      const path = /<path\b[^>]*class="node-bkg[^>]*\sd="([^"]*)"/.exec(group)?.[1];
      const circle = /<circle\b[^>]*>/.exec(group)?.[0];
      let box: Box | null = null;
      if (rect) {
        const [w, h] = [num(attr(rect, "width")), num(attr(rect, "height"))];
        box = { x: x + num(attr(rect, "x")) + w / 2, y: y + num(attr(rect, "y")) + h / 2, hw: w / 2, hh: h / 2 };
      } else if (path && pathHalf(path)) {
        const [hw, hh] = pathHalf(path)!;
        box = { x, y, hw, hh };
      } else if (circle) {
        const r = num(attr(circle, "r"));
        box = { x, y, hw: r, hh: r, round: true };
      }
      if (box && Object.values(box).every(Number.isFinite)) {
        boxes.set(n, box);
        ink.push(box);
      } else measured = false;
      return all;
    })
    .replace(/(<g class="node mindmap-node[^"]* leaf"[^>]*>(?:(?!<g class="label")[\s\S])*?<g class="label"[^>]*transform="translate\()[-\d.]+(, [-\d.]+\)")/g, "$10$2")
    .replace(/(<g class="label"[^>]*transform="translate\(0, [-\d.]+\)">(?:<rect\/>)?<g>(?:<rect[^>]*\/>)?<text)(?![^>]*text-anchor)/g, '$1 text-anchor="middle"')
    .replace(/<path\b[^>]*data-id="edge_(\d+)_(\d+)"[^>]*>/g, (tag, p: string, c: string) => {
      const a = boxes.get(p);
      const b = boxes.get(c);
      if (!a || !b) return tag;
      const [x1, y1] = exitPoint(a, b.x, b.y);
      const [x2, y2] = exitPoint(b, a.x, a.y);
      return tag.replace(/\sd="[^"]*"/, ` d="M${round(x1)},${round(y1)}L${round(x2)},${round(y2)}"`);
    });
  // Leaves no longer fill Mermaid's wide boxes, so crop to what is drawn.
  if (measured && ink.length) {
    const pad = z.node + look.haloPx;
    const x0 = Math.min(...ink.map((b) => b.x - b.hw)) - pad;
    const y0 = Math.min(...ink.map((b) => b.y - b.hh)) - pad;
    const x1 = Math.max(...ink.map((b) => b.x + b.hw)) + pad;
    const y1 = Math.max(...ink.map((b) => b.y + b.hh)) + pad;
    out = setViewBox(out, () => [x0, y0, x1 - x0, y1 - y0]);
  }
  return out;
}

/**
 * Lift subgraph titles above the edges, so an edge that crosses a title breaks
 * around it (its halo) instead of running over the text.
 */
function raiseClusterLabels(svg: string): string {
  let out = svg;
  const starts = [...out.matchAll(/<g class="clusters">/g)].map((m) => m.index!).reverse();
  for (const at of starts) {
    const clusters = groupAt(out, at);
    const labels: string[] = [];
    let i = clusters.indexOf('<g class="cluster-label"');
    let rest = clusters;
    while (i >= 0) {
      const g = groupAt(rest, i);
      if (!g) break;
      labels.push(g);
      rest = rest.slice(0, i) + rest.slice(i + g.length);
      i = rest.indexOf('<g class="cluster-label"', i);
    }
    const after = out.slice(at + clusters.length);
    // mermaid-cli 11 writes class="edgePaths", 12 writes class="edges edgePaths".
    const edges = /^\s*<g class="(?:[^"]*\s)?edgePaths(?:\s[^"]*)?">/.exec(after) ? groupAt(after, after.indexOf("<g")) : "";
    if (!labels.length || !edges) continue;
    hit("clusterLabels");
    const insertAt = after.indexOf(edges) + edges.length;
    out = out.slice(0, at) + rest + after.slice(0, insertAt) + `<g class="cluster-labels">${labels.join("")}</g>` + after.slice(insertAt);
  }
  return out;
}

/** Text that floats over lines: these text elements, and every text inside these groups. */
const FLOATING_TEXT = /<text\b[^>]*class="(?:messageText|loopText|commit-label|taskTextOutside(?:Right|Left))\b[^>]*>/g;
const FLOATING_GROUP = /<g class="(?:edgeLabel|edgeTerminals|cluster-label|node mindmap-node[^"]* leaf)"/g;

/** Attribute that marks a label for a halo until Chrome has measured it. */
export const HALO_MARK = "data-halo";

/** A halo behind one label: its text box in the label's own coordinates, and the colour underneath. */
export interface Halo { x: number; y: number; width: number; height: number; fill: string }

/** Mark every floating label for a halo; the renderer measures the marked labels in Chrome. */
export function markHalos(svg: string): string {
  const at = new Set<number>();
  for (const m of svg.matchAll(FLOATING_TEXT)) at.add(m.index!);
  for (const m of svg.matchAll(FLOATING_GROUP)) {
    const g = groupAt(svg, m.index!);
    for (const t of g.matchAll(/<text\b/g)) at.add(m.index! + t.index!);
  }
  let out = "";
  let from = 0;
  for (const i of [...at].sort((x, y) => x - y)) {
    out += svg.slice(from, i) + `<text ${HALO_MARK}=""`;
    from = i + "<text".length;
  }
  return out + svg.slice(from);
}

/**
 * Put a rect in the colour underneath each marked label just before it, so a
 * crossing line breaks around the text, and drop the marks. A rect rather than a
 * stroked copy of the text, so copying from the PDF gives each label once.
 * `halos` follows the marked labels in document order; without it (no Chrome
 * to measure with) the marks are only dropped. Mermaid's own box behind a
 * label takes the same colour.
 */
export function applyHalos(svg: string, halos: Array<Halo | null> | null, look: MermaidLook): string {
  const pad = look.haloPx;
  let k = 0;
  return svg.replace(new RegExp(`(<rect class="background"[^>]*\\/>)?<text ${HALO_MARK}=""([^>]*>)`, "g"), (_, bg: string | undefined, rest: string) => {
    const h = halos?.[k++];
    const tag = `<text${rest}`;
    const ok = h && h.width > 0 && h.height > 0;
    const before = bg ? (ok ? setAttr(bg, "style", `fill:${h.fill};stroke:none;`) : bg) : "";
    if (!ok) return before + tag;
    const transform = attr(tag, "transform");
    const rect = `<rect class="halo" x="${round(h.x - pad)}" y="${round(h.y)}" width="${round(h.width + 2 * pad)}" height="${round(h.height)}" style="fill:${h.fill};stroke:none;"${transform ? ` transform="${transform}"` : ""}/>`;
    return before + rect + tag;
  });
}

/** The `<g …>…</g>` element starting at `from`, matched by depth. */
function groupAt(svg: string, from: number): string {
  const re = /<g\b[^>]*?(\/?)>|<\/g>/g;
  re.lastIndex = from;
  let depth = 0;
  for (let m = re.exec(svg); m; m = re.exec(svg)) {
    if (m[0] === "</g>") depth--;
    else if (!m[1]) depth++;
    if (depth === 0) return svg.slice(from, m.index + m[0].length);
  }
  return "";
}

/** Replace the root viewBox with `f(current)`; leaves an SVG without one alone. */
function setViewBox(svg: string, f: (vb: number[]) => number[]): string {
  return svg.replace(/<svg\b[^>]*>/, (tag) => {
    const vb = attr(tag, "viewBox")?.split(/[\s,]+/).map(Number);
    return vb ? setAttr(tag, "viewBox", f(vb).map(round).join(" ")) : tag;
  });
}

/** Crop the root viewBox to `top`..`bottom`, keeping its x range. */
function setViewBoxY(svg: string, top: number, bottom: number): string {
  return setViewBox(svg, (vb) => [vb[0]!, top, vb[2]!, bottom - top]);
}

/** Advance width of one character of a mono family, in em (fonts/metrics.json). */
function monoEm(family: string): number {
  try {
    const m = JSON.parse(readFileSync(join(FONTS_DIR, "metrics.json"), "utf8")) as Record<string, number>;
    return m[family] ?? 0.6;
  } catch {
    return 0.6;
  }
}

/**
 * Gantt: draw the grid over the section bands rather than under them, square
 * the bars, turn milestones into diamonds, move labels that don't fit their bar
 * beside it, thin out axis labels that would collide, and crop the space
 * reserved above the bars and below the axis.
 */
function fixGantt(svg: string, look: MermaidLook): string {
  const z = sizes(look);
  const bars = new Map<string, { x: number; w: number }>();
  let out = svg
    .replace(/<g class="today">[\s\S]*?<\/g>/g, "") // moves with the clock
    // The milestone turn moves to an attribute (below); Typst's renderer reads the CSS one as no turn at all.
    .replace(/(\.milestone\s*\{[^}]*?)transform\s*:[^;}]*;?/g, "$1")
    .replace(/<rect\b[^>]*class="task [^>]*>/g, (tag) => {
      let t = setAttr(setAttr(tag, "rx", 0), "ry", 0);
      const id = attr(t, "id");
      if (id) bars.set(id, { x: num(attr(t, "x")), w: num(attr(t, "width")) });
      // Mermaid turns milestones with a CSS transform, which Typst ignores.
      const origin = /^([-\d.]+)px ([-\d.]+)px$/.exec(attr(t, "transform-origin") ?? "");
      if (/\bmilestone\b/.test(attr(t, "class") ?? "") && origin) {
        const [cx, cy] = [origin[1], origin[2]];
        // Typst also honours transform-origin, which would offset the turn twice.
        t = setAttr(t.replace(/\stransform-origin="[^"]*"/, ""), "transform", `translate(${cx} ${cy}) rotate(45) scale(0.8) translate(-${cx} -${cy})`);
      }
      return t;
    });
  const box = attr(/<svg\b[^>]*>/.exec(out)?.[0] ?? "", "viewBox")?.split(/[\s,]+/).map(Number) ?? [];
  const right = box.length === 4 ? box[0]! + box[2]! : NaN;
  // A label wider than its bar (less a margin each side) prints beside it, as Mermaid does for short bars.
  const margin = mm(look.gantt.barHeight) / 2;
  out = out.replace(/<text\b[^>]*class="taskText [^"]*width-([\d.]+)[^"]*"[^>]*>/g, (tag, w: string) => {
    const bar = bars.get((attr(tag, "id") ?? "").replace(/-text$/, ""));
    const width = num(w);
    if (!bar || width + 2 * margin <= bar.w) return tag;
    hit("gantt");
    const n = /\btaskText(\d)\b/.exec(attr(tag, "class")!)?.[1] ?? "0";
    const fitsRight = !(right > 0) || bar.x + bar.w + 5 + width <= right;
    const t = setAttr(tag, "x", round(fitsRight ? bar.x + bar.w + 5 : bar.x - 5));
    return setAttr(t, "class", `${fitsRight ? "taskTextOutsideRight" : "taskTextOutsideLeft"} taskTextOutside${n} width-${w}`);
  });
  // Mermaid puts a label left of its bar when the right has no room, even if the
  // left has less (it then runs off the chart); such a label goes right, and the
  // chart widens to whatever right-hand labels need.
  const left = box[0] ?? 0;
  let reach = right;
  out = out.replace(/<text\b[^>]*class="taskTextOutside(Left|Right)\b[^"]*"[^>]*>([^<]*)/g, (all, side: string, label: string) => {
    const tag = /^<text\b[^>]*>/.exec(all)![0];
    const bar = bars.get((attr(tag, "id") ?? "").replace(/-text$/, ""));
    const width = num(/width-([\d.]+)/.exec(attr(tag, "class")!)?.[1]) || label.trim().length * 0.55 * z.small;
    if (!bar) return all;
    let t = tag;
    if (side === "Left" && bar.x - 5 - width < left) {
      hit("gantt");
      t = setAttr(setAttr(t, "x", round(bar.x + bar.w + 5)), "class", attr(t, "class")!.replace("taskTextOutsideLeft", "taskTextOutsideRight"));
    }
    if (/taskTextOutsideRight/.test(attr(t, "class")!)) reach = Math.max(reach, num(attr(t, "x")) + width + pt(1));
    return t + all.slice(tag.length);
  });
  if (reach > right) out = setViewBox(out, ([x, y, , h]) => [x!, y!, reach - x!, h!]);
  const at = out.indexOf('<g class="grid"');
  let grid = at >= 0 ? groupAt(out, at) : "";
  // Axis labels sit centred on their ticks; keep every k-th so neighbours keep a gap.
  const ticks = [...grid.matchAll(/<g class="tick"[^>]*transform="translate\(([-\d.]+),[^)]*\)"[^>]*>[\s\S]*?<\/g>/g)];
  if (ticks.length > 1) {
    const pitch = Math.min(...ticks.slice(1).map((m, i) => num(m[1]) - num(ticks[i]![1])));
    const widest = Math.max(...ticks.map((m) => (/<text\b[^>]*>([^<]*)<\/text>/.exec(m[0])?.[1] ?? "").length)) * monoEm(look.monoFont) * z.label;
    const every = pitch > 0 ? Math.ceil((widest + pt(look.gantt.tickGapPt)) / pitch) : 1;
    if (every > 1) {
      hit("gantt");
      let i = 0;
      grid = grid.replace(/(<g class="tick"[^>]*>[\s\S]*?)(<text\b[^>]*>[^<]*<\/text>)/g, (all, head: string) => (i++ % every ? head : all));
    }
  }
  const orig = at >= 0 ? groupAt(out, at) : "";
  const bandsAt = out.search(/<g><rect\b[^>]*class="section section/);
  if (orig && bandsAt > at) {
    hit("gantt");
    out = out.slice(0, at) + out.slice(at + orig.length);
    const bands = groupAt(out, bandsAt - orig.length);
    const end = bandsAt - orig.length + bands.length;
    out = bands ? out.slice(0, end) + grid + out.slice(end) : out.slice(0, at) + grid + out.slice(at);
  } else if (orig) out = out.slice(0, at) + grid + out.slice(at + orig.length);
  const axis = /<g class="grid" transform="translate\([-\d.]+, ?([-\d.]+)\)"/.exec(out);
  return axis ? setViewBoxY(out, GANTT_TOP - mm(look.gantt.cropTop), num(axis[1]) + mm(look.gantt.cropBottom)) : out;
}

/**
 * Timeline: no arrowheads or drop lines; a dot marks each period on the axis,
 * periods sit just above it and events just below.
 */
function fixTimeline(svg: string, look: MermaidLook): string {
  const tl = SHRINK.timeline!;
  const t = look.timeline;
  const lines = [...svg.matchAll(/<g class="lineWrapper"><line\b[^>]*>/g)].map((m) => m[0]);
  const axis = lines.find((l) => attr(l, "y1") === attr(l, "y2"));
  if (!axis) return svg;
  const ay = num(attr(axis, "y1"));
  const dots = lines
    .filter((l) => l !== axis)
    .map((l) => `<circle cx="${attr(l, "x1")}" cy="${ay}" r="${round(mm(t.dot) / tl)}" fill="${look.k3}"/>`)
    .join("");
  // Box heights come from each node path's first move-to (its height less the 5 px corner).
  const height = (g: string): number => num(/class="node-bkg[^"]*" d="M0 ([\d.]+)/.exec(g)?.[1]) + 5;
  const wrappers = [...svg.matchAll(/<g class="(taskWrapper|eventWrapper)" transform="translate\(([-\d.]+), ([-\d.]+)\)">/g)];
  const periods = wrappers.filter((m) => m[1] === "taskWrapper");
  const events = wrappers.filter((m) => m[1] === "eventWrapper");
  if (!periods.length || !events.length) return svg;
  const pY = num(periods[0]![3]);
  const pH = Math.max(...periods.map((m) => height(groupAt(svg, m.index!))));
  const eY = Math.min(...events.map((m) => num(m[3])));
  const dP = ay - mm(t.periodGap) / tl - pH - pY;
  const dE = ay + mm(t.eventGap) / tl - eY;
  const bottom = Math.max(...events.map((m) => num(m[3]) + dE + height(groupAt(svg, m.index!))));
  const out = svg
    .replace(/<g class="lineWrapper"><line\b[^>]*>(?:<\/line>)?<\/g>/g, (g) => (g.includes(axis) ? g.replace(/\smarker-end="[^"]*"/, "") : ""))
    .replace(/<g class="(taskWrapper|eventWrapper)" transform="translate\(([-\d.]+), ([-\d.]+)\)">/g, (_, c: string, x: string, y: string) =>
      `<g class="${c}" transform="translate(${x}, ${round(num(y) + (c === "taskWrapper" ? dP : dE))})">`)
    .replace(/<\/svg>\s*$/, `${dots}</svg>`);
  return setViewBoxY(out, pY + dP + mm(t.cropTop) / tl, bottom);
}

/**
 * Pie: legend swatches and rows at design size (Mermaid packs rows 22 px apart
 * at any text size), and the empty bands above and below the circle cropped.
 */
function fixPie(svg: string, look: MermaidLook): string {
  const f = SHRINK.pie!;
  const swatch = mm(look.pie.swatch) / f;
  const gap = mm(look.pie.swatchGap) / f;
  const pitch = mm(look.pie.legendPitch) / f;
  const fs = sizes(look).text / f;
  const rows = [...svg.matchAll(/<g class="legend" transform="translate\(([-\d.]+),([-\d.]+)\)">/g)];
  let i = 0;
  let out = svg.replace(/(<g class="legend" transform="translate\()([-\d.]+),([-\d.]+)(\)">)<rect\b([^>]*?)\/?>(<text\b[^>]*>)/g,
    (_, a: string, x: string, _y: string, b: string, rect: string, text: string) => {
      const y = (i++ - rows.length / 2) * pitch + (pitch - swatch) / 2;
      const r = setAttr(setAttr(`<rect${rect}/>`, "width", round(swatch)), "height", round(swatch));
      const t = setAttr(setAttr(text, "x", round(swatch + gap)), "y", round(swatch / 2 + fs * 0.35));
      return `${a}${x},${round(y)}${b}${r}${t}`;
    });
  // Slice labels follow the slices in order; each takes the colour that reads on its own slice.
  const fills = [...out.matchAll(/<path\b[^>]*class="pieCircle"[^>]*>/g)].map((m) => attr(m[0], "fill") ?? "");
  let k = 0;
  out = out.replace(/<text\b[^>]*class="slice"[^>]*>/g, (tag) => {
    const fill = fills[k++];
    if (!fill || Number.isNaN(luminance(fill))) return tag;
    const style = attr(tag, "style") ?? "";
    return setAttr(tag, "style", `${style.replace(/;?\s*$/, ";")}fill:${labelColourOn(fill, look)};`);
  });
  // Small slices print no value (their labels would collide); the legend still names them.
  out = out.replace(/<text\b[^>]*class="slice"[^>]*>([\d.]+)%<\/text>/g, (t, v: string) => (num(v) < look.pie.labelMinPercent ? "" : t));
  const centre = /<g transform="translate\(([-\d.]+),([-\d.]+)\)"><circle[^>]*r="([\d.]+)"[^>]*class="pieOuterCircle"/.exec(out);
  const titled = /<text[^>]*class="pieTitleText"[^>]*>[^<]/.test(out);
  // Mermaid reserves a legend gap that the design's swatch and gap replace.
  return setViewBox(out, ([x, y, w, h]) => {
    const width = w! + swatch + gap - look.pie.legendGapPx;
    if (!centre || titled) return [x!, y!, width, h!];
    const cy = num(centre[2]);
    const r = num(centre[3]) + 2;
    const half = Math.max(r, (rows.length / 2) * pitch);
    const x0 = num(centre[1]) - r;
    return [x0, cy - half, width - (x0 - x!), 2 * half];
  });
}

/** WCAG relative luminance of a `#rrggbb` colour; NaN for anything else. */
function luminance(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return NaN;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1]!.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** WCAG contrast ratio between two colours. */
const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

/** Text colour for a label on `fill`: k1 on light fills, paper on dark ones, whichever reads better. */
export function labelColourOn(fill: string, look: MermaidLook): string {
  return contrast(fill, look.k1) >= contrast(fill, look.paper) ? look.k1 : look.paper;
}

/** Git graph: small commit dots and rings in place of Mermaid's 10 px circles; auto ids hidden if the look says so. */
function fixGitGraph(svg: string, source: string, look: MermaidLook): string {
  const f = mm(look.gitGraph.dot) / 10;
  const inset = pt(look.gitGraph.mergeInsetPt);
  const auto = autoGitIds(source);
  let out = svg
    .replace(/<circle\b[^>]*class="commit[^>]*>/g, (tag) => setAttr(tag, "r", round(num(attr(tag, "r")) * f - (/commit-merge/.test(tag) ? inset : 0))))
    // Cherry-picks still get random `<seq>-<7 hex>` ids; anything written in the source is the user's own.
    .replace(/\b(\d+)-([0-9a-f]{7})\b/g, (m, n: string) => {
      if (source.includes(m)) return m;
      hit("gitIds");
      return `${n}-${stableHex(`${source}\n${n}`, 4)}`;
    });
  if (look.gitGraph.autoIds === "hide") {
    out = out.replace(/<rect class="commit-label-bkg"[^>]*\/><text\b[^>]*class="commit-label"[^>]*>([^<]*)<\/text>/g, (all, id: string) => (auto.has(id) ? "" : all));
  }
  return out;
}

/** The id stableGitIds gives commit `n`: 4 hex digits from its position alone, skipping ids already taken. */
function autoGitId(n: number, taken: Set<string>): string {
  for (let salt = 0; ; salt++) {
    const id = stableHex(`mdpdf-git ${n} ${salt}`, 4);
    if (!taken.has(id)) return id;
  }
}

/** Ids in a stableGitIds result that it made up rather than the author wrote. */
function autoGitIds(source: string): Set<string> {
  const out = new Set<string>();
  let seq = 0;
  for (const m of source.matchAll(/^[ \t]*(?:commit|merge|cherry-pick)\b[^\r\n]*/gm)) {
    const n = seq++;
    const id = /\bid\s*:\s*"([^"]*)"/.exec(m[0])?.[1];
    for (let salt = 0; salt < 4 && id; salt++) if (id === stableHex(`mdpdf-git ${n} ${salt}`, 4)) out.add(id);
  }
  return out;
}

/**
 * Give every git `commit` and `merge` without an `id:` a stable one, so Mermaid
 * doesn't invent a random id that changes the drawing on every run. Other
 * diagram types pass through unchanged.
 */
export function stableGitIds(source: string): string {
  const body = source.replace(/^\s*---\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n/, "");
  const first = body.split(/\r?\n/).map((l) => l.trim()).find((l) => l && !l.startsWith("%%"));
  if (!first || !/^gitGraph\b/.test(first)) return source;
  let seq = 0;
  // Short ids, so neighbouring labels don't run into each other; never one the author already used.
  const taken = new Set([...source.matchAll(/\bid\s*:\s*"([^"]*)"/g)].map((m) => m[1]!));
  return source.replace(/^([ \t]*)(commit|merge|cherry-pick)\b([^\r\n]*)/gm, (line, indent: string, kind: string, rest: string) => {
    const n = seq++;
    const comment = rest.indexOf("%%");
    const args = comment >= 0 ? rest.slice(0, comment) : rest;
    if (kind === "cherry-pick" || /\bid\s*:/.test(args)) return line;
    hit("gitIds");
    const auto = autoGitId(n, taken);
    taken.add(auto);
    const id = ` id: "${auto}"`;
    return `${indent}${kind}${args.replace(/\s*$/, "")}${id}${comment >= 0 ? " " + rest.slice(comment) : ""}`;
  });
}

/** Drop external references (`@import`, `url(http…)`) from CSS, so nothing loads from the network. */
function offlineCss(css: string): string {
  return css
    .replace(/@import\b[^;]*;?/gi, "")
    .replace(/url\(\s*(['"]?)\s*(?:https?:)?\/\/[^)]*\)/gi, "none");
}

/** Rewrite the attributes of one tag: bundled fonts, clamped rect corners, no external links. */
function fixTag(tag: string, look: MermaidLook): string {
  const maxR = pt(look.maxRadius);
  let t = tag
    // Quotes inside style attributes arrive as &quot;, which hides the declaration's end.
    .replace(/\sstyle="([^"]*)"/g, (_, v: string) => ` style="${offlineCss(fontDecls(v.replace(/&quot;/g, "'"), look))}"`)
    .replace(/\sfont-family="([^"]*)"/g, (_, v: string) => ` font-family="${families(v.replace(/&quot;/g, ""), look).join(", ")}"`)
    .replace(/\s(?:xlink:)?href="\s*(?:https?:)?\/\/[^"]*"/gi, "");
  // Sequence block labels carry Mermaid's inline font; the theme's mono role applies instead.
  if (/\sclass="(?:loopText|labelText)\b/.test(t)) t = t.replace(/\sstyle="([^"]*)"/, (_, v: string) => ` style="${v.replace(/font-(?:family|size)\s*:[^;]*;?\s*/g, "")}"`);
  if (/^<rect\b/.test(t)) t = t.replace(/\s(rx|ry)="([\d.]+)"/g, (m, a: string, v: string) => (num(v) > maxR ? ` ${a}="${maxR}"` : m));
  return t;
}

/**
 * Make Mermaid's SVG safe and stable for Typst: natural size in px, bundled
 * fonts only, corners clamped, nothing that changes between runs. Returns null
 * when the SVG still holds HTML labels, which Typst would draw blank.
 */
export function finishSvg(svg: string, source: string, look: MermaidLook): string | null {
  if (/<foreignObject/i.test(svg)) return null;
  const kind = diagramKind(svg);
  // XMLSerializer escapes `<` and `>` in text, so `<[^>]+>` only ever matches tags.
  let out = svg
    .replace(/<style>([\s\S]*?)<\/style>/g, (_, css: string) =>
      // Typst's CSS parser doesn't need animations, and their nested braces can derail it.
      `<style>${offlineCss(fontDecls(css.replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, ""), look))}</style>`)
    .replace(/<[^>]+>/g, (tag) => fixTag(tag, look));
  out = mergeTspans(out);

  if (look.markerScale[kind]) out = scaleMarkers(out, look.markerScale[kind]);
  if (kind === "class") out = reachMarkers(out, look.markerScale.class!, sizes(look).edge);
  if (kind === "flowchart-v2" || kind === "class") out = liftEdgeLabels(out, look);
  if (kind === "flowchart-v2") out = raiseClusterLabels(out);
  if (kind === "mindmap") out = fixMindmap(out, look);
  if (kind === "timeline") out = fixTimeline(out, look);
  if (kind === "gitGraph") out = fixGitGraph(out, source, look);
  if (kind === "gantt") out = fixGantt(out, look);
  if (kind === "pie") out = fixPie(out, look);
  out = markHalos(out);
  // Base64 copies of edge geometry (large and unused by Typst), and icon ids iconify randomises per run.
  const icons = new Map<string, string>();
  out = out
    .replace(/<[^>]+>/g, (tag) => tag.replace(/\sdata-points="[^"]*"/g, ""))
    .replace(/IconifyId[0-9a-f]+/g, (id) => icons.get(id) ?? (icons.set(id, `IconifyId${icons.size}`), `IconifyId${icons.size - 1}`));

  // Natural size from the viewBox, so 1 px lands as 0.75 pt in Typst. The box
  // grows to whole points: Typst's PNG export draws an SVG from a texture of
  // whole pixels, and at a fractional size it drops a row and a column of it,
  // cutting through any glyph there (PDF output is unaffected).
  return out.replace(/<svg\b[^>]*>/, (tag) => {
    const vb = attr(tag, "viewBox")?.trim().split(/[\s,]+/).map(Number);
    if (!vb || vb.length !== 4 || vb.some((n) => !Number.isFinite(n))) return tag;
    const f = SHRINK[kind] ?? 1;
    const [w, h] = [vb[2]! * f, vb[3]! * f].map((v) => Math.ceil(round(v * 0.75)) / 0.75);
    const t = setAttr(tag.replace(/\s(width|height|style)="[^"]*"/g, ""), "viewBox", [vb[0]!, vb[1]!, w! / f, h! / f].map(round).join(" "));
    return t.replace(/<svg\b/, `<svg width="${round(w!)}" height="${round(h!)}"`);
  });
}

/** Short deterministic hex digest (FNV-1a, salted and repeated to length). */
function stableHex(s: string, len: number): string {
  let out = "";
  for (let salt = 0; out.length < len; salt++) {
    let h = 0x811c9dc5 ^ salt;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    out += (h >>> 0).toString(16).padStart(8, "0");
  }
  return out.slice(0, len);
}

/** The width an SVG from finishSvg lays out at, in px; 0 if it has none. */
export function svgWidth(svg: string): number {
  return num(attr(/<svg\b[^>]*>/.exec(svg)?.[0] ?? "", "width")) || 0;
}

/** Whether fitting this diagram into the look's column would scale its text below the readable floor. */
export function belowFloor(svg: string, look: MermaidLook): boolean {
  const w = svgWidth(svg);
  return w > 0 && mm(look.columnWidth) / w < look.fit.floor;
}

/** The size in pt the diagram's main text prints at once the column has scaled it. */
export function printSize(svg: string, look: MermaidLook): number {
  const w = svgWidth(svg);
  return look.fontSize * (w > 0 ? Math.min(1, mm(look.columnWidth) / w) : 1);
}

/** The diagram type Mermaid drew, from the SVG's role description. */
export const diagramKind = (svg: string): string => /aria-roledescription="([^"]+)"/.exec(svg)?.[1] ?? "";

/**
 * Types tighterLook can narrow. Gantt already lays out at the column's width;
 * pie and timeline sit on Mermaid's fixed grids (200 px timeline columns hold
 * ~190 px boxes); git steps commits a fixed 40 px, and lining up parallel
 * branches instead runs tags into commit ids; ER and state take no spacing.
 */
export const TIGHTENS = new Set(["flowchart-v2", "sequence", "class", "mindmap"]);

/** The look with layout spacing and padding tightened, for a second, narrower render. */
export function tighterLook(look: MermaidLook): MermaidLook {
  const f = look.fit.tighten;
  const { flowchart: fc, sequence: sq } = look;
  return {
    ...look,
    flowchart: { ...fc, padding: fc.padding * f, nodeSpacing: fc.nodeSpacing * f, rankSpacing: fc.rankSpacing * f },
    sequence: { ...sq, actorMargin: sq.actorMargin * f },
    class: { ...look.class, padding: look.class.padding * f },
    mindmap: { ...look.mindmap, padding: look.mindmap.padding * f },
  };
}
