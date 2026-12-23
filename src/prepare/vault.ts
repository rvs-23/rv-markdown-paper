/** Finds the Obsidian vault a note lives in, and resolves files the way Obsidian does. */
import { existsSync, lstatSync, readdirSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";

export interface Vault {
  /** Vault root, or the note's own folder when no `.obsidian` is found. */
  root: string;
  /** Vault name (root folder name), used as the default series. */
  name: string;
  /** Whether a real `.obsidian` folder was found. */
  isVault: boolean;
}

export function findVault(notePath: string): Vault {
  const start = dirname(resolve(notePath));
  let dir = start;
  while (true) {
    if (existsSync(join(dir, ".obsidian"))) return { root: dir, name: basename(dir), isVault: true };
    const up = dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  return { root: start, name: basename(start), isVault: false };
}

const SKIP = new Set([".obsidian", ".trash", ".git", "node_modules"]);
const MAX_ENTRIES = 50_000;
// Outside a vault the note's folder may be ~/Downloads: search only shallow
// subfolders (an `images/` folder beside the note), never the whole tree.
const LOOSE_DEPTH = 2;

export interface IndexOptions {
  /** False for a note outside any vault: the name search covers only a few folder levels below the note. */
  isVault?: boolean;
  /** Receives the warning when the walk hits the entry cap. */
  warnings?: string[];
}

/** Every file under the root, built once per run (vaults are thousands of files, not millions). */
export class FileIndex {
  private byName: Map<string, string[]> | null = null;
  private readonly isVault: boolean;
  private readonly warnings: string[] | undefined;
  constructor(readonly root: string, opts: IndexOptions = {}) {
    this.isVault = opts.isVault ?? true;
    this.warnings = opts.warnings;
  }

  /** Symlinked directories are not entered (loops, escapes); symlinked files are indexed. */
  private build(): Map<string, string[]> {
    const map = new Map<string, string[]>();
    const seen = new Set<string>();
    let count = 0;
    let capped = false;
    const maxDepth = this.isVault ? Infinity : LOOSE_DEPTH;
    const walk = (dir: string, depth: number): void => {
      let real: string;
      let entries: string[];
      try {
        real = realpathSync(dir);
        if (seen.has(real)) return;
        seen.add(real);
        entries = readdirSync(dir);
      } catch {
        return;
      }
      for (const e of entries.sort()) {
        if (capped) return;
        if (SKIP.has(e)) continue;
        if (++count > MAX_ENTRIES) {
          capped = true;
          this.warnings?.push(`vault has more than ${MAX_ENTRIES} entries: only part of it was searched for links`);
          return;
        }
        const p = join(dir, e);
        let st;
        try {
          st = lstatSync(p);
          if (st.isSymbolicLink()) {
            st = statSync(p);
            if (st.isDirectory()) continue;
            // A link that leaves the vault would let an embed read outside it.
            if (!insideReal(this.root, p)) continue;
          }
        } catch {
          continue;
        }
        if (st.isDirectory()) {
          if (depth < maxDepth) walk(p, depth + 1);
        }
        else {
          const key = e.toLowerCase();
          const hits = map.get(key);
          if (hits) hits.push(p);
          else map.set(key, [p]);
        }
      }
    };
    walk(this.root, 0);
    return map;
  }

  /**
   * Resolve a link target the way Obsidian does: relative to the note first, then
   * a path from the vault root, then the shortest-path match by file name.
   */
  resolve(target: string, fromDir: string, exts: string[] = [""]): string | null {
    let clean = target;
    try {
      clean = decodeURIComponent(target);
    } catch {
      // A bare `%` (`100%.png`) isn't an escape; use the target as written.
    }
    clean = clean.replace(/^\/+/, "");
    for (const ext of exts) {
      const name = clean + ext;
      for (const base of [fromDir, this.root]) {
        const p = resolve(base, name);
        if (inside(this.root, p) && existsSync(p) && statSync(p).isFile() && insideReal(this.root, p)) return p;
      }
    }
    this.byName ??= this.build();
    for (const ext of exts) {
      const hits = this.byName.get(basename(clean + ext).toLowerCase());
      if (hits?.length) return [...hits].sort((a, b) => a.split(sep).length - b.split(sep).length || (a < b ? -1 : a > b ? 1 : 0))[0]!;
    }
    return null;
  }
}

/** Whether a file is a Markdown note, by its extension. */
export function isNoteFile(path: string): boolean {
  return /\.(?:md|markdown)$/i.test(path);
}

export function inside(root: string, p: string): boolean {
  const r = relative(root, p);
  return r === "" || (!r.startsWith("..") && !r.startsWith(sep) && !/^[A-Za-z]:/.test(r));
}

/** `inside`, after following symlinks on both sides: a link can't lead out of the root. */
export function insideReal(root: string, p: string): boolean {
  try {
    return inside(realpathSync(root), realpathSync(p));
  } catch {
    return false;
  }
}

/** Path as Typst sees it: absolute from the compile root, forward slashes. */
export function rootPath(root: string, p: string): string {
  return "/" + relative(root, p).split(sep).join("/");
}
