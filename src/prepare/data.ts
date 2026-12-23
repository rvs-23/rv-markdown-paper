/** What the prepare step attaches to tree nodes for the generator to read. */
import type { Root } from "mdast";

export interface ImageData { path?: string | null; width?: number; naturalPx?: number; svg?: boolean; id?: string }
export interface EmbedData {
  kind: "image" | "note" | "file" | "missing";
  path?: string;
  label?: string;
  tree?: Root;
  naturalPx?: number;
  /** Typst is told an image is SVG; it can't tell by itself after a long comment. */
  svg?: boolean;
}
/** `pdf` (base64) replaces `svg` for diagrams whose text Typst's SVG renderer can't shape. */
export interface MermaidData { svg?: string; pdf?: string; title?: string; source: string }
