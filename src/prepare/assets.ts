/**
 * Resolves images and Obsidian embeds before generation and attaches the result to
 * each node, so the generator stays synchronous and file-system free.
 */
import { readFileSync } from "node:fs";
import { basename, dirname, extname } from "node:path";
import type { Root, RootContent, Heading, Image, Parent } from "mdast";
import type { EmbedNode } from "../parse/markdown.js";
import { parseMarkdown } from "../parse/markdown.js";
import { splitFrontMatter } from "../parse/frontmatter.js";
import type { EmbedData, ImageData } from "./data.js";
import { FileIndex, isNoteFile, rootPath } from "./vault.js";
import { undrawable } from "../render.js";

const IMAGE = new Set([".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp"]);
const FILE_ONLY = new Set([".pdf", ".mp3", ".wav", ".m4a", ".ogg", ".flac", ".mp4", ".mov", ".webm", ".mkv"]);

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (const x of b) c = CRC_TABLE[(c ^ x) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Every PNG chunk is whole and passes its checksum, from IHDR to IEND. */
function pngIntact(b: Buffer): boolean {
  let off = 8;
  let first = true;
  while (off + 12 <= b.length) {
    const len = b.readUInt32BE(off);
    const type = b.subarray(off + 4, off + 8).toString("latin1");
    if (off + 12 + len > b.length) return false;
    if (first && type !== "IHDR") return false;
    if (crc32(b.subarray(off + 4, off + 8 + len)) !== b.readUInt32BE(off + 8 + len)) return false;
    if (type === "IEND") return true;
    off += 12 + len;
    first = false;
  }
  return false;
}

/** JPEG segments chain from the start marker to a frame header and the scan. */
function jpegIntact(b: Buffer): boolean {
  let off = 2;
  let frame = false;
  while (off + 4 <= b.length) {
    if (b[off] !== 0xff) return false;
    const m = b[off + 1]!;
    if (m === 0xff) { off++; continue; }
    if (m === 0xda) return frame;
    if ((m >= 0xc0 && m <= 0xcf) && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) frame = true;
    off += 2 + b.readUInt16BE(off + 2);
  }
  return false;
}

/**
 * True when the file is a PNG, JPEG, GIF, WebP or SVG that looks whole. Typst
 * aborts the whole build on an image it can't decode, so a damaged file is caught
 * here and printed as a missing reference instead.
 */
export function isImage(path: string): boolean {
  let b: Buffer;
  try {
    b = readFileSync(path);
  } catch {
    return false;
  }
  const at = (off: number, s: string) => b.subarray(off, off + s.length).toString("latin1") === s;
  if (at(0, "\x89PNG\r\n\x1a\n")) return pngIntact(b);
  if (at(0, "\xff\xd8\xff")) return jpegIntact(b);
  if (at(0, "GIF87a") || at(0, "GIF89a")) return gifIntact(b);
  if (at(0, "RIFF") && at(8, "WEBP")) return webpIntact(b);
  return svgIntact(b.toString("utf8"));
}

/** GIF blocks chain from the screen descriptor to the trailer, with at least one image. */
function gifIntact(b: Buffer): boolean {
  if (b.length < 13) return false;
  const table = (flags: number) => (flags & 0x80 ? 3 * 2 ** ((flags & 7) + 1) : 0);
  let off = 13 + table(b[10]!);
  // Data sub-blocks: a length byte, that many bytes, until a zero length.
  const subBlocks = (): boolean => {
    while (off < b.length) {
      const n = b[off++]!;
      if (n === 0) return true;
      off += n;
    }
    return false;
  };
  let image = false;
  while (off < b.length) {
    const tag = b[off++]!;
    if (tag === 0x3b) return image;
    if (tag === 0x21) {
      off++;
      if (!subBlocks()) return false;
    } else if (tag === 0x2c) {
      if (off + 9 > b.length) return false;
      off += 9 + table(b[off + 8]!) + 1;
      if (!subBlocks()) return false;
      image = true;
    } else return false;
  }
  return false;
}

/** A WebP holds its whole RIFF payload and starts with an image chunk. */
function webpIntact(b: Buffer): boolean {
  if (b.length < 20 || b.length < 8 + b.readUInt32LE(4)) return false;
  const chunk = b.subarray(12, 16).toString("latin1");
  return (chunk === "VP8 " || chunk === "VP8L" || chunk === "VP8X") && b.length >= 20 + b.readUInt32LE(16);
}

/**
 * An SVG is well-formed XML whose root is an `svg` element in the SVG namespace:
 * every tag closes, in order; no attribute repeats; every `&` starts a predefined,
 * numeric or declared entity. Prolog, comments, CDATA, processing instructions and a
 * doctype are skipped. These are the faults Typst's SVG reader stops the build on.
 */
export function svgIntact(src: string): boolean {
  const open: string[] = [];
  const entities = new Set(["lt", "gt", "amp", "quot", "apos"]);
  const entityOk = (text: string) =>
    [...text.matchAll(/&([^;\s&<]*)(;?)/g)].every((m) => m[2] === ";" && (entities.has(m[1]!) || /^#(\d+|x[0-9a-f]+)$/i.test(m[1]!)));
  let root: string | null = null;
  let i = src.charCodeAt(0) === 0xfeff ? 1 : 0;
  while (i < src.length) {
    const lt = src.indexOf("<", i);
    const text = src.slice(i, lt < 0 ? src.length : lt);
    if (open.length === 0 && text.trim()) return false;
    if (!entityOk(text)) return false;
    if (lt < 0) break;
    const skip = (start: string, end: string): boolean => {
      if (!src.startsWith(start, lt)) return false;
      const e = src.indexOf(end, lt + start.length);
      i = e < 0 ? -1 : e + end.length;
      return true;
    };
    if (skip("<!--", "-->") || skip("<![CDATA[", "]]>") || skip("<?", "?>")) {
      if (i < 0) return false;
      continue;
    }
    if (src.startsWith("<!", lt)) {
      // A doctype, possibly with an internal subset that declares entities.
      const m = /^<!DOCTYPE[^[>]*(\[[\s\S]*?\])?\s*>/i.exec(src.slice(lt));
      if (!m) return false;
      for (const e of (m[1] ?? "").matchAll(/<!ENTITY\s+([^\s%]+)/g)) entities.add(e[1]!);
      i = lt + m[0].length;
      continue;
    }
    // A tag: scan to its `>` outside quoted attribute values.
    let j = lt + 1;
    let quote = "";
    for (; j < src.length; j++) {
      const ch = src[j]!;
      if (quote) { if (ch === quote) quote = ""; }
      else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === ">") break;
    }
    if (j >= src.length) return false;
    const tag = src.slice(lt + 1, j);
    i = j + 1;
    const close = tag.startsWith("/");
    const name = /^\/?\s*([^\s/>]+)/.exec(tag)?.[1];
    if (!name) return false;
    if (close) {
      if (open.pop() !== name) return false;
      continue;
    }
    const attrs = new Map<string, string>();
    for (const a of tag.slice(name.length).matchAll(/([^\s=\/]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      if (attrs.has(a[1]!)) return false;
      const value = a[2] ?? a[3] ?? "";
      if (!entityOk(value)) return false;
      attrs.set(a[1]!, value);
    }
    if (root === null) {
      root = name;
      // `svg` with the default namespace, or `p:svg` with `xmlns:p`.
      const prefix = name.includes(":") ? name.slice(0, name.indexOf(":")) : null;
      if (attrs.get(prefix ? `xmlns:${prefix}` : "xmlns") !== "http://www.w3.org/2000/svg") return false;
    } else if (open.length === 0) return false;
    if (!tag.endsWith("/")) open.push(name);
  }
  return root !== null && /^(\w+:)?svg$/.test(root) && open.length === 0;
}

/** Typst's format name for an image file, read from its first bytes. */
export function imageFormat(b: Buffer): "png" | "jpg" | "gif" | "webp" | "svg" {
  const at = (off: number, s: string) => b.subarray(off, off + s.length).toString("latin1") === s;
  if (at(0, "\x89PNG")) return "png";
  if (at(0, "\xff\xd8")) return "jpg";
  if (at(0, "GIF8")) return "gif";
  if (at(0, "RIFF") && at(8, "WEBP")) return "webp";
  return "svg";
}

/** What the template needs to know about an image file: its pixel width, or that it is an SVG. */
function imageFacts(path: string): Pick<ImageData, "naturalPx" | "svg"> {
  const naturalPx = pixelWidth(path) ?? undefined;
  return naturalPx === undefined && imageFormat(readFileSync(path)) === "svg" ? { svg: true } : { naturalPx };
}

/**
 * Pixel width of a raster image, read from its header. Images print at 96 px per
 * inch with or without `|n`; Typst would otherwise size a bare PNG at 72 dpi.
 * SVG returns null: Typst already sizes it at 96 dpi.
 */
export function pixelWidth(path: string): number | null {
  try {
    return headerWidth(readFileSync(path));
  } catch {
    // Unreadable, or a header shorter than it claims.
    return null;
  }
}

function headerWidth(b: Buffer): number | null {
  const s = (off: number, str: string) => b.subarray(off, off + str.length).toString("latin1") === str;
  if (s(0, "\x89PNG")) return b.readUInt32BE(16);
  if (s(0, "GIF8")) return b.readUInt16LE(6);
  if (s(0, "RIFF") && s(8, "WEBP")) {
    if (s(12, "VP8 ")) return b.readUInt16LE(26) & 0x3fff;
    if (s(12, "VP8L")) return 1 + (((b[22]! & 0x3f) << 8) | b[21]!);
    if (s(12, "VP8X")) return 1 + b.readUIntLE(24, 3);
    return null;
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    // Walk JPEG segments to the first start-of-frame marker.
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1]!;
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return b.readUInt16BE(i + 7);
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

/** Warns and returns false when an image the index found can't be drawn. */
function readable(file: string, shown: string, warnings: string[]): boolean {
  if (isImage(file)) return true;
  warnings.push(`image not readable: ${shown} (damaged, or not a PNG/JPEG/GIF/WebP/SVG)`);
  return false;
}

/** `depth` stops embeds inside embedded notes: one level of transclusion, never a loop. */
export function prepareAssets(tree: Root, notePath: string, index: FileIndex, warnings: string[], depth = 0): void {
  const dir = dirname(notePath);
  visit(tree, (node) => {
    if (node.type === "image") {
      const img = node as Image;
      const d = ((img.data ??= {}) as ImageData);
      if (/^[a-z]+:/i.test(img.url)) {
        d.path = null;
        warnings.push(`image ${img.url}: only local files are embedded`);
        return;
      }
      const p = index.resolve(img.url, dir);
      d.path = p && readable(p, img.url, warnings) ? rootPath(index.root, p) : null;
      if (p && d.path) Object.assign(d, imageFacts(p));
      if (!p) warnings.push(`image not found: ${img.url}`);
    } else if (node.type === "embed") {
      const e = node as EmbedNode & { data?: EmbedData };
      e.data = resolveEmbed(e, dir, index, warnings, depth === 0);
    }
  });
}

/**
 * Images that pass the file checks but that Typst still can't decode (an SVG with
 * an unquoted attribute or no size, a WebP or GIF whose data is damaged) become a
 * missing reference with a warning, like any unreadable image, so one bad file
 * can't stop the build. Embedded notes are checked too.
 */
export async function dropUndrawable(trees: Root[], root: string, warnings: string[]): Promise<void> {
  const uses = new Map<string, (() => void)[]>();
  const svgs = new Set<string>();
  const use = (path: string, drop: () => void) => uses.set(path, [...(uses.get(path) ?? []), drop]);
  const collect = (tree: Root) => visit(tree, (node) => {
    if (node.type === "image") {
      const d = (node as Image).data as ImageData | undefined;
      if (d?.path && d.svg) svgs.add(d.path);
      if (d?.path) use(d.path, () => (d.path = null));
    } else if (node.type === "embed") {
      const e = node as EmbedNode & { data?: EmbedData };
      if (e.data?.path && e.data.svg) svgs.add(e.data.path);
      if (e.data?.kind === "image" && e.data.path) use(e.data.path, () => (e.data = { kind: "missing" }));
      if (e.data?.tree) collect(e.data.tree);
    }
  });
  trees.forEach(collect);
  const others = [...uses.keys()].filter((p) => !svgs.has(p));
  for (const path of (await Promise.all([undrawable(others, root), undrawable([...svgs], root, "svg")])).flat()) {
    warnings.push(`image can't be drawn: ${path.slice(1)} (Typst can't decode it)`);
    for (const drop of uses.get(path)!) drop();
  }
}

function resolveEmbed(e: EmbedNode, dir: string, index: FileIndex, warnings: string[], notes: boolean): EmbedData {
  const [file, ...anchorParts] = e.target.split("#");
  const anchor = anchorParts.join("#");
  const ext = extname(file ?? "").toLowerCase();
  if (IMAGE.has(ext)) {
    const p = index.resolve(file!, dir);
    if (!p) warnings.push(`embed not found: ${e.target}`);
    return p && readable(p, file!, warnings) ? { kind: "image", path: rootPath(index.root, p), ...imageFacts(p) } : { kind: "missing" };
  }
  if (FILE_ONLY.has(ext)) return { kind: "file", label: basename(file!) };
  if (!notes) return { kind: "missing" };
  const p = file ? index.resolve(file, dir, isNoteFile(file) ? [""] : [".md", ""]) : null;
  if (!p) {
    warnings.push(`embed not found: ${e.target}`);
    return { kind: "missing" };
  }
  if (!isNoteFile(p)) {
    warnings.push(`embed ${e.target}: this file type can't be drawn, so only its name prints`);
    return { kind: "file", label: basename(p) };
  }
  // An embed's front matter never prints, so a fault in it costs a warning, not the build.
  const { body } = splitFrontMatter(readFileSync(p, "utf8"), (reason) =>
    warnings.push(`embed ${e.target}: ${reason.split("\n")[0]!.replace(/:$/, "")}`));
  let tree = parseMarkdown(body, warnings);
  const name = basename(p, extname(p));
  if (anchor) {
    const section = sliceSection(tree, anchor);
    if (!section) {
      warnings.push(`embed not found: ${e.target}`);
      return { kind: "missing" };
    }
    tree = section;
  }
  prepareAssets(tree, p, index, warnings, 1);
  const label = anchor ? `${name} › ${anchor.replace(/^\^/, "")}` : name;
  return { kind: "note", label, tree };
}

/** The section under the heading named `anchor`, up to the next heading of the same or higher level. */
function sliceSection(tree: Root, anchor: string): Root | null {
  const want = anchor.trim().toLowerCase();
  // An orientation section wraps its heading and body; unwrapped, the note reads as
  // written, and the embed ignores the orientation, as other containers do.
  const kids = tree.children.flatMap((k) =>
    k.type === "containerDirective" && (k.name === "landscape" || k.name === "portrait") ? k.children : [k]) as RootContent[];
  const i = kids.findIndex((k) => k.type === "heading" && plain(k).trim().toLowerCase() === want);
  if (i < 0) return null;
  const depth = (kids[i] as Heading).depth;
  let j = i + 1;
  while (j < kids.length && !(kids[j]!.type === "heading" && (kids[j] as Heading).depth <= depth)) j++;
  // Footnote definitions usually sit at the end of the note, outside the section.
  const defs = kids.filter((k, x) => k.type === "footnoteDefinition" && (x < i + 1 || x >= j));
  return { type: "root", children: [...kids.slice(i + 1, j), ...defs] };
}

function plain(n: RootContent): string {
  if ("value" in n) return String(n.value);
  if ("children" in n) return (n.children as RootContent[]).map(plain).join("");
  return "";
}

function visit(node: Root | RootContent, fn: (n: RootContent) => void): void {
  if (node.type !== "root") fn(node);
  // A callout's title is lifted out of its children, so it is visited on its own.
  const title = (node as { type: string; title?: RootContent[] | null }).type === "callout" ? (node as { title?: RootContent[] | null }).title : null;
  if (title) for (const k of title) visit(k, fn);
  if ("children" in node) for (const k of (node as Parent).children as RootContent[]) visit(k, fn);
}
