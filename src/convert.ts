/** The pipeline: read → options → parse → prepare → generate → compile. */
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, isAbsolute, resolve } from "node:path";
import type { Heading, PhrasingContent, Root } from "mdast";
import { resolveOptions, type CliLayer, type ResolvedOptions } from "./options.js";
import { splitFrontMatter } from "./parse/frontmatter.js";
import { parseMarkdown } from "./parse/markdown.js";
import { dropUndrawable, imageFormat, isImage, prepareAssets } from "./prepare/assets.js";
import { uncovered } from "./prepare/coverage.js";
import { mermaidBlocks, prepareMermaid, type MermaidLook, type Renderer } from "./prepare/mermaid.js";
import { FileIndex, findVault, rootPath } from "./prepare/vault.js";
import { generate, type DocMeta } from "./generate/typst.js";
import { undrawable } from "./render.js";
import { bodyWidthMm, loadTokens, type Tokens } from "./theme.js";

export interface Prepared {
  typst: string;
  root: string;
  options: ResolvedOptions;
  warnings: string[];
  /** The LaTeX of every formula set as maths. */
  formulas: string[];
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Front matter `date:` prints as "2 November 2026"; anything that isn't a real calendar date prints as written. */
export function formatDate(v: unknown): string | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  if (v instanceof Date && !isNaN(v.getTime())) {
    return `${v.getUTCDate()} ${MONTHS[v.getUTCMonth()]} ${v.getUTCFullYear()}`;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v).trim());
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    // Date.UTC rolls 31 February over to March, so a changed month or day means it never existed.
    const t = new Date(Date.UTC(y, mo - 1, d));
    if (t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d) return `${d} ${MONTHS[mo - 1]} ${m[1]}`;
  }
  return String(v);
}

/**
 * One warning naming up to ten characters no bundled font covers. `typst` is the
 * generated source: all that prints, front matter and embedded notes included, and
 * nothing that doesn't, once file paths and footnote names are taken out.
 */
function coverageWarning(typst: string, warnings: string[]): void {
  const missing = uncovered(typst.replace(/read\("(?:[^"\\]|\\.)*", encoding: none\)|#note(?:-again)?\("(?:[^"\\]|\\.)*"/g, ""));
  if (!missing.length) return;
  const label = (c: string) => `${c} (U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")})`;
  const more = missing.length > 10 ? `, and ${missing.length - 10} more` : "";
  warnings.push(`no bundled font covers: ${missing.slice(0, 10).map(label).join(", ")}${more}; they may print as boxes`);
}

function text(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined;
  const s = String(v).trim();
  return s || undefined;
}

/** The first `#` heading is the title; later `#` headings act as `##`. */
function takeTitle(tree: Root): PhrasingContent[] | null {
  const i = tree.children.findIndex((n) => n.type === "heading" && n.depth === 1);
  if (i < 0) return null;
  // Only a leading title counts; a `#` further down is a section.
  const before = tree.children.slice(0, i).filter((n) => n.type !== "html" && n.type !== "definition");
  if (before.length) return null;
  const h = tree.children[i] as Heading;
  tree.children.splice(i, 1);
  return h.children;
}

/** The diagram palette and fonts for this document's paper, accent, font set and page size. */
/** Mermaid's colours, fonts and sizes from the tokens, for a column on a page of `orient`. */
export function mermaidLook(tokens: Tokens, o: ResolvedOptions, orient: ResolvedOptions["orientation"] = o.orientation): MermaidLook {
  const paper = tokens.paper[o.paperBg];
  const acc = tokens.accent[o.accent];
  const col = (v: string) => (v.startsWith("paper.") ? (paper as Record<string, string>)[v.slice(6)]! : v);
  const ts = o.pageSize === "A5" ? tokens.page.a5TypeScale : 1;
  const m = tokens.mermaid;
  return {
    paper: paper.base, p7: paper.p7, p11: paper.p11, p21: paper.p21,
    ...tokens.ink,
    acc: col(acc.acc), accText: col(acc.accText), cont: col(acc.cont), onCont: col(acc.onCont),
    textFont: tokens.fonts[o.font].text, monoFont: tokens.fonts[o.font].mono,
    // A5 scales type down; edge labels are already at the smallest size that still reads.
    fontSize: m.fontSize * ts, labelSize: Math.max(m.labelMonoSize * ts, m.labelFloorPt), messageSize: m.messageSize * ts, memberSize: m.memberSize * ts,
    nodeStroke: m.nodeStroke, edgeStroke: m.edgeStroke, thickEdgeStroke: m.thickEdgeStroke, lifeline: m.lifeline, maxRadius: m.maxRadius,
    haloPx: m.haloPx, markerScale: Object.fromEntries(Object.entries(m.markerScale).filter(([k]) => k !== "$comment")) as Record<string, number>, fit: { floor: m.fit.floor, tighten: m.fit.tighten },
    columnWidth: bodyWidthMm(tokens, o, orient),
    flowchart: m.flowchart, sequence: m.sequence, class: m.class, gantt: m.gantt,
    pie: m.pie, timeline: m.timeline, mindmap: m.mindmap,
    gitGraph: { ...m.gitGraph, autoIds: m.gitGraph.autoIds as "short" | "hide" },
  };
}

/**
 * The header logo's bytes. A `--logo` path is the user's own, read from anywhere,
 * relative to the working folder; a front matter `logo:` resolves like an embed,
 * inside the vault. A missing file, or one Typst can't draw, warns and prints no logo.
 */
async function loadLogo(logo: string | undefined, fromCli: boolean, notePath: string, index: FileIndex, warnings: string[]): Promise<DocMeta["logo"]> {
  if (!logo) return undefined;
  const file = fromCli ? resolve(logo) : index.resolve(logo, dirname(notePath));
  if (!file || !existsSync(file) || !isImage(file)) {
    warnings.push(`logo not found or not a PNG/JPEG/GIF/WebP/SVG: ${logo}`);
    return undefined;
  }
  const b = readFileSync(file);
  const format = imageFormat(b);
  if ((await undrawable([`/${basename(file)}`], dirname(file), format)).length) {
    warnings.push(`logo can't be drawn: ${logo} (Typst can't decode it)`);
    return undefined;
  }
  // Typst reads a logo in the vault itself; decoding base64 in the template is slow.
  const inside = rootPath(index.root, file);
  return inside.startsWith("/../") || isAbsolute(inside.slice(1)) ? { data: b.toString("base64"), format } : { path: inside, format };
}

/**
 * `mermaid` null means diagrams print as code; `mermaidWanted` says whether that
 * was asked for (--no-mermaid) or is because mermaid-cli wasn't found. `badMath`
 * holds formulas a first build failed on, with the reason; they print as code.
 */
export async function prepare(inputPath: string, cli: CliLayer, mermaid: Renderer | null, mermaidWanted = false, badMath?: Map<string, string>): Promise<Prepared> {
  const path = resolve(inputPath);
  const source = readFileSync(path, "utf8");
  const fm = splitFrontMatter(source);
  const warnings: string[] = [];
  const options = resolveOptions(cli, fm.data, warnings);
  const vault = findVault(path);
  const index = new FileIndex(vault.root, { isVault: vault.isVault, warnings });

  const tokens = loadTokens();
  const tree = parseMarkdown(fm.body, warnings);
  // Obsidian notes often keep the title in front matter (or the file name) instead of a `#` heading.
  const fmTitle = text(fm.data.title);
  const titleHeading = takeTitle(tree);
  const title = titleHeading ?? (fmTitle ? [{ type: "text" as const, value: fmTitle }] : null);
  prepareAssets(tree, path, index, warnings);
  // The title left the tree before preparation; its images are prepared too.
  const titleTree: Root | null = title ? { type: "root", children: [{ type: "paragraph", children: title }] } : null;
  if (titleTree) prepareAssets(titleTree, path, index, warnings);
  await dropUndrawable(titleTree ? [tree, titleTree] : [tree], vault.root, warnings);
  if (!mermaid && mermaidWanted && mermaidBlocks(tree).length) {
    warnings.push("mermaid-cli not found: diagrams print as code (install @mermaid-js/mermaid-cli, or set MDPDF_MMDC)");
  }
  await prepareMermaid(tree, mermaid, (orient) => mermaidLook(tokens, options, orient ?? options.orientation));

  const meta: DocMeta = {
    badMath,
    title,
    titleIsHeading: titleHeading !== null,
    subtitle: text(fm.data.subtitle),
    date: formatDate(fm.data.date),
    locator: text(fm.data.locator) ?? basename(dirname(path)),
    // Outside a vault both defaults are the note's folder; print it once, in the header.
    series: text(fm.data.series) ?? (vault.isVault || text(fm.data.locator) ? vault.name : undefined),
  };
  meta.logo = await loadLogo(options.logo, cli.logo !== undefined, path, index, warnings);
  const formulas = new Set<string>();
  const typst = generate(tree, options, tokens, meta, warnings, formulas);
  coverageWarning(typst, warnings);
  // One problem can be met twice (a heading renders for the body and the contents).
  return { typst, root: vault.root, options, warnings: [...new Set(warnings)], formulas: [...formulas] };
}
