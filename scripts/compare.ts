/**
 * Builds compare/index.html: every design page beside our render of the same
 * Markdown and flags. Design pages are screenshotted from the Claude Design HTML
 * with agent-browser (cached in compare/design/); ours are rendered fresh.
 *
 *   npx tsx scripts/compare.ts            # render ours, reuse cached design shots
 *   npx tsx scripts/compare.ts --design   # re-shoot the design pages too
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { prepare } from "../src/convert.js";
import { compile } from "../src/render.js";
import { mermaidRenderer } from "../src/prepare/mmdc.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DESIGN = join(ROOT, "design", "claude-design");
const OUT = join(ROOT, "compare");

interface Case {
  id: string;
  label: string;
  /** Design HTML file and the indexes of its [data-page] elements for this case. */
  html: string;
  pages: number[];
  md: string;
  flags: Record<string, string | boolean>;
}

const md = (f: string) => join(DESIGN, f);
const CASES: Case[] = [
  { id: "01", label: "Default · spark-skew", html: "01 Default spark-skew.dc.html", pages: [0, 1, 2, 3], md: md("spark-skew.md"), flags: {} },
  { id: "02", label: "Lesson · word-counter", html: "02 Lesson python-301.dc.html", pages: [0, 1, 2, 3], md: md("word-counter.md"), flags: {} },
  { id: "03", label: "Lesson · tmux-101", html: "03 Lesson tmux-101.dc.html", pages: [0, 1, 2, 3], md: md("tmux-101.md"), flags: {} },
  { id: "04", label: "Lesson · guitar-201 · --section-numbers", html: "04 Lesson guitar-201.dc.html", pages: [0, 1, 2, 3], md: md("guitar-201.md"), flags: { "section-numbers": true } },
  { id: "05", label: "Default · Hindi + Kannada", html: "05 Essay Hindi Kannada.dc.html", pages: [0, 1], md: md("essay-scripts.md"), flags: {} },
  { id: "06", label: "Components", html: "06 Components.dc.html", pages: [0, 1, 2, 3, 4], md: join(ROOT, "tests/fixtures/vault/notes/components.md"), flags: {} },
  { id: "08a", label: "Atkinson · default", html: "08 Config font Atkinson.dc.html", pages: [0, 1, 2, 3], md: md("spark-skew.md"), flags: { font: "atkinson" } },
  { id: "08b", label: "Atkinson · lesson", html: "08 Config font Atkinson.dc.html", pages: [4, 5, 6, 7, 8], md: md("word-counter.md"), flags: { font: "atkinson" } },
  { id: "09a", label: "Glacier · default", html: "09 Config papers A5.dc.html", pages: [0], md: md("spark-skew.md"), flags: { "paper-bg": "glacier" } },
  { id: "09b", label: "Platinum · default", html: "09 Config papers A5.dc.html", pages: [1], md: md("spark-skew.md"), flags: { "paper-bg": "platinum" } },
  { id: "09c", label: "Glacier · lesson", html: "09 Config papers A5.dc.html", pages: [2], md: md("word-counter.md"), flags: { "paper-bg": "glacier" } },
  { id: "09d", label: "Platinum · lesson", html: "09 Config papers A5.dc.html", pages: [3], md: md("word-counter.md"), flags: { "paper-bg": "platinum" } },
  { id: "09e", label: "Cue right · tmux-101", html: "09 Config papers A5.dc.html", pages: [4, 5, 6], md: md("tmux-101.md"), flags: { "cue-side": "right" } },
  { id: "09f", label: "A5 · default", html: "09 Config papers A5.dc.html", pages: [7, 8, 9], md: md("spark-skew.md"), flags: { "page-size": "A5" } },
  { id: "09g", label: "A5 · lesson", html: "09 Config papers A5.dc.html", pages: [10, 11, 12], md: md("word-counter.md"), flags: { "page-size": "A5" } },
];

function ab(...args: string[]): string {
  return execFileSync("agent-browser", args, { encoding: "utf8" });
}

function shootDesign(html: string, pages: number[], prefix: string): void {
  ab("set", "viewport", "5200", "9000");
  ab("open", "file://" + join(DESIGN, html));
  ab("wait", "6000");
  for (const i of pages) {
    ab("eval", `document.querySelectorAll('[data-page]')[${i}].setAttribute('data-shot','s${i}')`);
    ab("scrollintoview", `[data-shot=s${i}]`);
    ab("wait", "800");
    ab("screenshot", `[data-shot=s${i}]`, join(OUT, "design", `${prefix}-${i}.png`));
  }
}

async function main(): Promise<void> {
  const reshoot = process.argv.includes("--design");
  mkdirSync(join(OUT, "design"), { recursive: true });
  rmSync(join(OUT, "ours"), { recursive: true, force: true });
  mkdirSync(join(OUT, "ours"), { recursive: true });
  const mermaid = mermaidRenderer();
  const sections: string[] = [];
  for (const c of CASES) {
    const prefix = c.html.slice(0, 2);
    const missing = c.pages.some((i) => !existsSync(join(OUT, "design", `${prefix}-${i}.png`)));
    if (reshoot || missing) shootDesign(c.html, c.pages, prefix);
    const p = await prepare(c.md, c.flags, mermaid);
    const { warnings } = await compile(p.typst, p.root, join(OUT, "ours", `${c.id}.png`), { ppi: 96 });
    const ours = readdirSync(join(OUT, "ours")).filter((f) => f.startsWith(`${c.id}-`)).sort((a, b) => parseInt(a.slice(c.id.length + 1)) - parseInt(b.slice(c.id.length + 1)));
    const flags = Object.entries(c.flags).map(([k, v]) => (v === true ? `--${k}` : `--${k} ${v}`)).join(" ");
    const rows = Math.max(ours.length, c.pages.length);
    const pairs: string[] = [];
    for (let i = 0; i < rows; i++) {
      const d = c.pages[i] !== undefined ? `<img src="design/${prefix}-${c.pages[i]}.png">` : `<div class="none">no design page</div>`;
      const o = ours[i] ? `<img src="ours/${ours[i]}">` : `<div class="none">no page</div>`;
      pairs.push(`<div class="pair"><figure>${d}<figcaption>design ${i + 1}</figcaption></figure><figure>${o}<figcaption>ours ${i + 1}</figcaption></figure></div>`);
    }
    const warn = warnings.length ? `<p class="warn">${warnings.join("<br>")}</p>` : "";
    sections.push(`<section id="c${c.id}"><h2>${c.id} · ${c.label}</h2><p class="cmd">mdpdf ${c.md.split("/").pop()} ${flags}</p>${warn}<div class="pages">${pairs.join("")}</div></section>`);
    console.log(`${c.id}: ${ours.length} pages (design ${c.pages.length})`);
  }
  const nav = CASES.map((c) => `<a href="#c${c.id}">${c.id}</a>`).join(" ");
  writeFileSync(join(OUT, "index.html"), `<!doctype html><meta charset="utf-8"><title>mdpdf · design vs ours</title>
<style>
body{margin:0;background:#CDCED2;font:14px/1.4 system-ui,sans-serif;color:#11131A}
nav{position:sticky;top:0;background:#11131A;color:#fff;padding:8px 16px;z-index:1}nav a{color:#fff;margin-right:10px}
section{padding:24px}h2{margin:0 0 4px;font-weight:500}.cmd{font-family:monospace;color:#4A4D57;margin:0 0 12px}
.pages{display:flex;flex-direction:column;gap:28px}.pair{display:flex;gap:12px;align-items:flex-start}
figure{margin:0}figure img{width:560px;display:block;box-shadow:0 1px 3px rgba(0,0,0,.2)}figcaption{font-size:12px;color:#4A4D57}
.none{width:560px;height:200px;display:flex;align-items:center;justify-content:center;color:#686C76;border:1px dashed #8B8E97}
.warn{color:#B72119;font-family:monospace}
</style><nav>${nav}</nav>${sections.join("\n")}`);
  console.log(`wrote ${join(OUT, "index.html")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
