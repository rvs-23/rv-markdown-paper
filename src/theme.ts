/**
 * Resolves tokens.json against the options into one flat theme, then serialises it
 * as a Typst dictionary. All design decisions (paper/accent pairing, A5 scaling,
 * font set, Indic adjustments) happen here so the Typst template only reads values.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { ResolvedOptions } from "./options.js";

export const TOKENS_PATH = fileURLToPath(new URL("../tokens/tokens.json", import.meta.url));

// The token file is the design contract: its type is the file's own shape, so a
// renamed or missing token fails the type-check wherever it is read.
export type Tokens = typeof import("../tokens/tokens.json", { with: { type: "json" } });

export function loadTokens(): Tokens {
  return JSON.parse(readFileSync(TOKENS_PATH, "utf8"));
}

/** A value emitted verbatim into Typst (lengths, colours, raw expressions). */
export class Raw {
  constructor(readonly code: string) {}
}
const pt = (n: number) => new Raw(`${round(n)}pt`);
const mm = (n: number) => new Raw(`${round(n)}mm`);
const em = (n: number) => new Raw(`${round(n)}em`);
const rgb = (hex: string) => new Raw(`rgb("${hex}")`);
const round = (n: number) => Math.round(n * 1000) / 1000;

export interface Theme {
  [k: string]: unknown;
}

/** Build the resolved theme for one document. */
export function resolveTheme(tokens: Tokens, o: ResolvedOptions): Theme {
  const paper = tokens.paper[o.paperBg];
  const accent = tokens.accent[o.accent];
  const fonts = tokens.fonts[o.font];
  const a5 = o.pageSize === "A5";
  const ts = a5 ? tokens.page.a5TypeScale : 1;
  const ss = a5 ? tokens.page.a5SpaceScale : 1;
  const indic = o.lang === "hi" || o.lang === "kn";
  const lead = indic ? tokens.indic.leadingScale : 1;

  const colour = (v: string): string => (v.startsWith("paper.") ? (paper as Record<string, string>)[v.slice(6)]! : v);
  const c: Record<string, Raw> = {
    paper: rgb(paper.base), p7: rgb(paper.p7), p10: rgb(paper.p10), p11: rgb(paper.p11), p21: rgb(paper.p21),
    acc: rgb(colour(accent.acc)), accText: rgb(colour(accent.accText)),
    cont: rgb(colour(accent.cont)), onCont: rgb(colour(accent.onCont)),
  };
  for (const [k, v] of Object.entries(tokens.ink as Record<string, string>)) c[k] = rgb(v);

  const indicFonts = [tokens.fonts.indic.hi, tokens.fonts.indic.kn, ...tokens.fonts.symbolFallback];
  const f = {
    text: [fonts.text, ...indicFonts],
    heading: [fonts.heading, fonts.text, ...indicFonts],
    display: [fonts.display, fonts.text, ...indicFonts],
    mono: [fonts.mono, ...indicFonts],
    serif: [fonts.serif, fonts.text, ...indicFonts],
    serifWeight: fonts.serifWeight,
    monoAdvance: (tokens.fonts.monoAdvanceEm as Record<string, number>)[fonts.mono]!,
    ascender: fonts.ascender,
    descender: fonts.descender,
  };

  // Each type role becomes a dict the template feeds straight into text()/par().
  const t: Record<string, unknown> = {};
  for (const [name, r] of Object.entries(tokens.type as Record<string, any>)) {
    if (typeof r !== "object" || r.size === undefined) continue;
    const serif = !!r.serif;
    let size = r.size * ts * (serif ? fonts.serifScale : 1);
    let leading = r.leading * ts * lead;
    let tracking = r.tracking ?? 0;
    let caps = !!r.caps;
    // Indic scripts have no capitals: labels print a little larger, untracked.
    if (indic && caps) {
      size = tokens.indic.labelSize * ts;
      leading = tokens.indic.labelLeading * ts;
      tracking = 0;
      caps = false;
    }
    t[name] = {
      size: pt(size),
      leading: pt(leading),
      weight: serif ? fonts.serifWeight : (r.weight ?? 400),
      tracking: em(tracking),
      fill: c[r.ink] ?? c.k0,
      font: serif ? "serif" : r.mono ? "mono" : (r.face ?? "text"),
      caps,
      italic: serif || !!r.italic,
    };
  }

  const page = tokens.page[o.pageSize];
  const sp = tokens.space;
  const s = {
    paragraph: mm(sp.paragraph * ss), block: mm(sp.block * ss), figureAbove: mm(sp.figureAbove * ss),
    captionAbove: mm(sp.captionAbove * ss),
    h2: sp.h2.map((n: number) => mm(n * ss)), h3: sp.h3.map((n: number) => mm(n * ss)),
    h4: sp.h4.map((n: number) => mm(n * ss)), h5: sp.h5.map((n: number) => mm(n * ss)),
    h6: sp.h6.map((n: number) => mm(n * ss)),
    signatureAbove: mm(sp.signatureAbove * ss), signatureGap: mm(sp.signatureGap * ss),
    subtitleAbove: mm(sp.subtitleAbove * ss), dateAbove: mm(sp.dateAbove * ss),
    listItem: mm(sp.listItem * ss), listAbove: mm(sp.listAbove * ss),
    rowGap: mm(sp.rowGap * ss), rowGapH3: mm(sp.rowGapH3 * ss),
    qaAnswerGap: mm(sp.qaAnswerGap * ss), numeralBelow: mm(sp.numeralBelow * ss), h3NumeralGap: mm(sp.h3NumeralGap * ss),
    h2NumeralGap: mm(sp.h2NumeralGap * ss),
    bulletColumn: mm(sp.bulletColumn * ss), numeralColumn: mm(sp.numeralColumn * ss),
    hrWidth: mm(sp.hr.width * ss), hrStroke: pt(sp.hr.stroke), hrAround: mm(sp.hr.around * ss),
  };

  const L = tokens.lesson;
  const C = tokens.component;
  const lessonT = {
    cue: mm(page.cue), gutter: mm(page.gutter),
    sectionAbove: mm(L.sectionAbove * ss), hairline: pt(L.hairline), sectionBelow: mm(L.sectionBelow * ss),
    cueGap: mm(L.cueGap * ss), cueStack: mm(L.cueStack * ss), runHeadZone: mm(L.runHeadZone * ss),
    summaryAbove: mm(L.summary.above * ss), summaryRule: pt(L.summary.rule), summaryOutset: mm(L.summary.outset * ss),
    summaryInsetTop: mm(L.summary.insetTop * ss), summaryInsetBottom: mm(L.summary.insetBottom * ss),
  };
  const comp = {
    calloutRule: pt(C.callout.rule), calloutInset: C.callout.inset.map((n: number) => mm(n * ss)),
    calloutLabelGap: mm(C.callout.labelGap * ss), calloutTitleGap: mm(C.callout.titleGap * ss),
    calloutFoldGap: mm(C.callout.foldGap * ss),
    codeStripInset: C.code.stripInset.map((n: number) => mm(n * ss)),
    codePanelInset: C.code.panelInset.map((n: number) => mm(n * ss)),
    codeWholeBelow: C.code.wholeBelowLines,
    tableHeadRule: pt(C.table.headRule), tableRowRule: pt(C.table.rowRule), tableCellY: mm(C.table.cellY * ss),
    tableColumnGap: mm(C.table.columnGap * ss), tableNarrowSize: pt(C.table.narrowSize * ts),
    taskBox: mm(C.task.box * ts), taskStroke: pt(C.task.stroke), taskGap: mm(C.task.gap * ss),
    taskApart: mm(C.task.apart * ss), taskTick: pt(C.task.tick), taskDrop: pt(C.task.drop),
    taskLift: C.task.lift, taskTickPath: C.task.tickPath,
    inlineImageHeight: em(C.inlineImageHeight), captionLinesReserved: C.figure.captionLinesReserved,
    tableNarrowFrom: C.table.narrowFrom, tableWholeBelow: C.table.wholeBelowRows, tableKeepRows: C.table.keepRows, tableFloorSize: pt(C.table.floorSize), tableCardRow: C.table.cardRowShare, tableShrinkTo: C.table.shrinkTo, tableParagraphGap: mm(C.table.paragraphGap * ss),
    footnoteNumberGap: mm(C.footnote.numberGap * ss),
    quoteRule: pt(C.quote.rule), quoteInset: mm(C.quote.inset * ss),
    embedRule: pt(C.embed.rule), embedInset: mm(C.embed.inset * ss), embedLabelGap: mm(C.embed.labelGap * ss),
    footnoteRuleWidth: mm(C.footnote.ruleWidth * ss), footnoteRule: pt(C.footnote.rule),
    footnoteNumberColumn: mm(C.footnote.numberColumn * ss), footnoteUrlSize: pt(C.footnote.urlSize * ts),
    footnoteClearance: mm(C.footnote.clearance * ss), footnoteApart: mm(C.footnote.apart * ss),
    figureLabelColumn: mm(C.figure.labelColumn * ss), pxPerInch: C.figure.pxPerInch,
    linkUnderline: pt(C.link.underline), linkOffset: pt(C.link.offset),
    markPadX: mm(C.mark.padX), inlineCodePadX: mm(C.inlineCodePadX), inlineCodeScale: em(tokens.type.inlineCode.scale),
    inlineMathScale: em(tokens.type.inlineMath.scale),
    keepWithNext: pt(C.keepWithNext * ss),
    logoHeight: mm(C.logo.height * ss),
    watermarkSize: pt(C.watermark.size * ts), watermarkAngle: new Raw(`${C.watermark.angle}deg`), watermarkFill: c[C.watermark.tone],
    kbdStroke: pt(C.kbd.stroke), kbdRadius: pt(C.kbd.radius),
    tocIndent: mm(C.toc.indent * ss), tocBelow: mm(C.toc.below * ss), coverTitleAt: C.cover.titleAt,
  };

  // Callout looks resolve to colours here; `code` none means inline code sets plain.
  const looks: Record<string, Record<string, Raw | null>> = {};
  for (const [look, roles] of Object.entries(tokens.calloutLooks as Record<string, Record<string, string | null>>)) {
    looks[look] = Object.fromEntries(Object.entries(roles).map(([k, v]) => [k, v === null ? null : c[v] ?? null]));
  }
  const label = (k: string) => labelFor(tokens, o.lang, k, true);
  const land = o.orientation === "landscape";

  return {
    type: o.type,
    cueSide: o.cueSide,
    orientation: o.orientation,
    lang: o.lang,
    devanagariScale: em(tokens.indic.devanagariScale),
    strongWeight: tokens.type.strongWeight,
    // Indic scripts have no italic: emphasis prints heavier instead.
    emphasisWeight: indic ? tokens.indic.emphasisWeight : null,
    c,
    f,
    t,
    s,
    page: {
      // A landscape document swaps the sheet's sides; margins stay the same.
      width: mm(land ? page.height : page.width), height: mm(land ? page.width : page.height),
      top: mm(page.top), side: mm(page.side),
      headerTop: mm(page.headerTop), footerBottom: mm(page.footerBottom), footerGap: mm(page.footerGap),
      textWidth: mm(textWidthMm(tokens, o.pageSize, o.orientation)),
      // Body column width, used to measure blocks for keep-whole decisions.
      bodyWidth: mm(bodyWidthMm(tokens, o, o.orientation)),
    },
    lesson: lessonT,
    comp,
    looks,
    glyphs: tokens.glyphs,
    labels: { figure: label("figure"), continued: label("continued"), contents: label("contents") },
  };
}

/** Width of the body column in mm: the text width, less the cue column and gutter in a lesson. */
export function bodyWidthMm(tokens: Tokens, o: Pick<ResolvedOptions, "type" | "pageSize">, orient: "portrait" | "landscape" = "portrait"): number {
  const page = tokens.page[o.pageSize];
  const text = orient === "landscape" ? textWidthMm(tokens, o.pageSize, orient) : page.textWidth;
  return o.type === "lesson" ? text - page.cue - page.gutter : text;
}

/** Text width in mm: the token value in portrait; in landscape, the page height less both side margins. */
export function textWidthMm(tokens: Tokens, size: ResolvedOptions["pageSize"], orient: "portrait" | "landscape"): number {
  const page = tokens.page[size];
  return orient === "landscape" ? page.height - 2 * page.side : page.textWidth;
}

/**
 * Labels for callouts and lesson parts, in the document's script. Callout labels
 * print in capitals; `asWritten` keeps the English label's own case ("Fig.").
 */
export function labelFor(tokens: Tokens, lang: string, key: string, asWritten = false): string {
  const table = (tokens.indic.labels as Record<string, Record<string, string>>)[lang];
  const local = table?.[key.toLowerCase()];
  if (local) return local;
  const english = (tokens.labels as Record<string, string>)[key] ?? key;
  return asWritten ? english : english.toUpperCase();
}

function esc(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/** Serialise a JS value as a Typst expression. Dict keys must be valid identifiers. */
export function toTypst(v: unknown, indent = ""): string {
  if (v instanceof Raw) return v.code;
  if (v === null || v === undefined) return "none";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") return `"${esc(v)}"`;
  if (Array.isArray(v)) return `(${v.map((x) => toTypst(x, indent)).join(", ")}${v.length === 1 ? "," : ""})`;
  const inner = indent + "  ";
  const entries = Object.entries(v as Record<string, unknown>).map(([k, x]) => `${inner}${k}: ${toTypst(x, inner)}`);
  return entries.length ? `(\n${entries.join(",\n")},\n${indent})` : "(:)";
}
