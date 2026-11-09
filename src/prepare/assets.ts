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
import { FileIndex, rootPath } from "./vault.js";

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
function isImage(path: string): boolean {
  let b: Buffer;
  try {
    b = readFileSync(path);
  } catch {
    return false;
  }
  const at = (off: number, s: string) => b.subarray(off, off + s.length).toString("latin1") === s;
  if (at(0, "\x89PNG\r\n\x1a\n")) return pngIntact(b);
  if (at(0, "\xff\xd8\xff")) return jpegIntact(b);
  if (at(0, "GIF87a") || at(0, "GIF89a")) return b.length > 13;
  if (at(0, "RIFF") && at(8, "WEBP")) return b.length >= 8 + b.readUInt32LE(4);
  // SVG is text, possibly after a BOM, an XML prolog or a comment.
  return /<svg[\s>]|^\s*(\ufeff)?<\?xml/.test(b.subarray(0, 512).toString("utf8"));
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
      if (p && d.path) d.naturalPx = pixelWidth(p) ?? undefined;
      if (!p) warnings.push(`image not found: ${img.url}`);
    } else if (node.type === "embed") {
      const e = node as EmbedNode & { data?: EmbedData };
      e.data = resolveEmbed(e, dir, index, warnings, depth === 0);
    }
  });
}

function resolveEmbed(e: EmbedNode, dir: string, index: FileIndex, warnings: string[], notes: boolean): EmbedData {
  const [file, ...anchorParts] = e.target.split("#");
  const anchor = anchorParts.join("#");
  const ext = extname(file ?? "").toLowerCase();
  if (IMAGE.has(ext)) {
    const p = index.resolve(file!, dir);
    if (!p) warnings.push(`embed not found: ${e.target}`);
    return p && readable(p, file!, warnings) ? { kind: "image", path: rootPath(index.root, p), naturalPx: pixelWidth(p) ?? undefined } : { kind: "missing" };
  }
  if (FILE_ONLY.has(ext)) return { kind: "file", label: basename(file!) };
  if (!notes) return { kind: "missing" };
  const p = file ? index.resolve(file, dir, ext === ".md" ? [""] : [".md", ""]) : null;
  if (!p) {
    warnings.push(`embed not found: ${e.target}`);
    return { kind: "missing" };
  }
  const { body } = splitFrontMatter(readFileSync(p, "utf8"));
  let tree = parseMarkdown(body);
  const name = basename(p, ".md");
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
  const kids = tree.children;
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
  if ("children" in node) for (const k of (node as Parent).children as RootContent[]) visit(k, fn);
}
