import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { mermaidLook, prepare } from "../src/convert.js";
import { resolveOptions } from "../src/options.js";
import { loadTokens } from "../src/theme.js";
import { splitMermaidTitle } from "../src/prepare/mermaid.js";
import {
  BUNDLED_FAMILIES, applyHalos, belowFloor, finishSvg, labelColourOn, markHalos, mermaidConfig, mermaidCss, mm, printSize, pt, rewriteHits,
  stableGitIds, svgWidth, tighterLook, TIGHTENS,
} from "../src/prepare/mermaid-theme.js";
import { closeMermaidBrowser, findMmdc, hasComplexScript, mermaidRenderer } from "../src/prepare/mmdc.js";
import type { Drawing } from "../src/prepare/mermaid.js";
import { FONTS_DIR } from "../src/paths.js";

const look = mermaidLook(loadTokens(), resolveOptions({}, {}));
const lessonLook = mermaidLook(loadTokens(), resolveOptions({ type: "lesson" }, {}));
const svgOf = (body: string, role = "flowchart-v2") =>
  `<svg id="my-svg" width="100%" style="max-width: 300px;" viewBox="0 0 300 100" aria-roledescription="${role}">${body}</svg>`;

describe("mermaid theme", () => {
  const config = mermaidConfig(look);
  const vars = config.themeVariables as Record<string, string>;
  const css = mermaidCss(look);

  it("draws with the base theme and SVG text labels", () => {
    expect(config.theme).toBe("base");
    expect(config.htmlLabels).toBe(false);
    expect((config.flowchart as Record<string, unknown>).htmlLabels).toBe(false);
    expect(config.deterministicIds).toBe(true);
    expect((config.sequence as Record<string, unknown>).mirrorActors).toBe(false);
  });

  it("uses the look's text and mono families, at pt converted to px", () => {
    expect(vars.fontFamily).toBe(`'${look.textFont}'`);
    expect(vars.fontSize).toBe(`${pt(look.fontSize)}px`);
    expect(css).toContain(`.edgeLabel text,.edgeLabel tspan{font-family:'${look.monoFont}';font-size:${pt(look.labelSize)}px`);
    expect(BUNDLED_FAMILIES).toContain(look.textFont);
    expect(BUNDLED_FAMILIES).toContain(look.monoFont);
  });

  it("puts the accent on the accent class, notes, active and crit tasks only", () => {
    expect(css).toContain(`{stroke:${look.acc};}`);
    expect(css).toMatch(new RegExp(`\\.node\\.accent rect[^{]*\\{stroke:${look.acc}`));
    expect(vars.noteBkgColor).toBe(look.cont);
    expect(vars.noteTextColor).toBe(look.onCont);
    expect(vars.critBkgColor).toBe(look.acc);
    expect(vars.activeTaskBorderColor).toBe(look.acc);
    expect(vars.pie1).toBe(look.acc);
    expect(vars.primaryBorderColor).toBe(look.k4);
    expect(vars.primaryColor).toBe(look.p7);
    expect(vars.lineColor).toBe(look.k3);
  });

  it("uses the accent once per cycling palette", () => {
    const count = (prefix: string, n: number, colour: string) =>
      Array.from({ length: n }, (_, i) => vars[`${prefix}${i}`]).filter((c) => c === colour).length;
    expect(Array.from({ length: 12 }, (_, i) => vars[`pie${i + 1}`]).filter((c) => c === look.acc)).toHaveLength(1);
    expect(count("git", 8, look.acc)).toBe(1);
    expect(count("gitBranchLabel", 8, look.accText)).toBe(1);
    expect(css).not.toContain(`.branch-label5 text,.branch-label5 tspan{fill:${look.accText}`);
  });

  it("locks the design and safety keys against %%{init}%%", () => {
    expect(config.securityLevel).toBe("strict");
    for (const k of ["themeCSS", "themeVariables", "fontFamily", "deterministicIds", "htmlLabels", "look", "securityLevel", "maxTextSize"]) {
      expect(config.secure).toContain(k);
    }
  });

  it("takes layout from the tokens", () => {
    expect((config.flowchart as Record<string, unknown>).nodeSpacing).toBe(mm(look.flowchart.nodeSpacing));
    expect((config.sequence as Record<string, unknown>).actorMargin).toBe(mm(look.sequence.actorMargin));
    expect((config.gantt as Record<string, unknown>).barHeight).toBe(mm(look.gantt.barHeight));
    expect(css).toContain(`.classTitle,.classTitle text,.label-group text{font-weight:${look.class.titleWeight};}`);
  });

  it("sets design stroke widths", () => {
    expect(css).toContain(`.flowchart-link{stroke:${look.k3};stroke-width:${pt(look.edgeStroke)}px;}`);
    expect(css).toContain(`.actor-line{stroke:${look.k4};stroke-width:${pt(0.5)}px;stroke-dasharray:`);
  });
});

describe("finishSvg", () => {
  it("clamps corner radii to the design maximum", () => {
    const out = finishSvg(svgOf('<rect rx="5" ry="5"/><rect rx="1" ry="1"/>'), "", look)!;
    const radii = [...out.matchAll(/\br[xy]="([\d.]+)"/g)].map((m) => parseFloat(m[1]!));
    expect(Math.max(...radii)).toBeLessThanOrEqual(pt(look.maxRadius));
    expect(out).toContain('rx="1"');
  });

  it("keeps only bundled font families", () => {
    const body = `<style>#my-svg{font-family:"trebuchet ms",verdana,arial,sans-serif;}.x{font-family:var(--mermaid-font-family);}</style>` +
      `<text font-family="sans-serif" style="font-family: &quot;Open Sans&quot;, &quot;${look.monoFont}&quot;;">a</text>`;
    const out = finishSvg(svgOf(body), "", look)!;
    expect(out).not.toMatch(/trebuchet|verdana|arial|sans-serif|Open Sans|var\(/);
    expect(out).toContain(`font-family:'${look.textFont}'`);
    expect(out).toContain(`font-family="${look.textFont}"`);
    expect(out).toContain(`font-family:'${look.monoFont}'`);
  });

  it("gives the SVG its natural size in px", () => {
    const out = finishSvg(svgOf(""), "", look)!;
    expect(out).toMatch(/^<svg width="300" height="100"/);
    expect(out).not.toContain("max-width");
  });

  it("grows the SVG to whole points, so PNG export doesn't drop a pixel row through the text", () => {
    const out = finishSvg(`<svg viewBox="0 0 155.51 267.22" aria-roledescription="class"></svg>`, "", look)!;
    const [w, h] = [/width="([\d.]+)"/, /height="([\d.]+)"/].map((re) => parseFloat(re.exec(out)![1]!) * 0.75);
    expect(w).toBeCloseTo(Math.round(w!), 6);
    expect(h).toBeCloseTo(Math.round(h!), 6);
    expect(w).toBeGreaterThanOrEqual(155.51 * 0.75);
  });

  it("marks every floating label for a halo, and no node text", () => {
    const body = '<g class="node"><text>node</text></g><text x="1" class="messageText" style="font-size: 9px">hi</text>' +
      '<g class="edgeLabel"><g class="label"><text><tspan>yes</tspan></text></g></g><text class="commit-label">a1f3</text>' +
      '<g class="node mindmap-node section-0 leaf" id="n"><g class="label"><text>leaf</text></g></g>' +
      '<g class="cluster-label"><text>Group</text></g><text class="taskTextOutsideRight taskTextOutside0">late</text>';
    const out = markHalos(body);
    expect(out.match(/<text data-halo=""/g)).toHaveLength(6);
    expect(out).toContain('<g class="node"><text>node</text></g>');
  });

  it("draws halos as rects in the colour underneath, never as a second copy of the text", () => {
    const marked = markHalos('<g><rect class="background" x="0" y="0" width="9" height="9"/><text class="messageText" transform="translate(2,3)">hi</text></g>');
    const out = applyHalos(marked, [{ x: 1, y: 2, width: 10, height: 5, fill: "#EEEEFF" }], look);
    expect(out).not.toContain("data-halo");
    expect(out.match(/>hi</g)).toHaveLength(1);
    expect(out).toContain(`<rect class="halo" x="${1 - look.haloPx}" y="2" width="${10 + 2 * look.haloPx}" height="5" style="fill:#EEEEFF;stroke:none;" transform="translate(2,3)"/>`);
    // Mermaid's own label box takes the same colour.
    expect(out).toMatch(/<rect class="background"[^>]*style="fill:#EEEEFF;stroke:none;"/);
    // Without measurements the marks are only dropped.
    expect(applyHalos(marked, null, look)).toBe(marked.replace(' data-halo=""', ""));
  });

  it("joins word tspans so Typst gets each label as one run", () => {
    const inner = (t: string) => `<tspan font-style="normal" class="text-inner-tspan" font-weight="normal">${t}</tspan>`;
    const bold = (t: string) => `<tspan font-style="normal" class="text-inner-tspan" font-weight="bold">${t}</tspan>`;
    const out = finishSvg(svgOf(`<text><tspan class="text-outer-tspan row">${inner("हिंदी")}${inner(" लेबल")}${bold(" b")}${inner(" c")}</tspan></text>`), "", look)!;
    expect(out).toContain(`${inner("हिंदी लेबल")}${bold(" b")}${inner(" c")}`);
  });

  it("takes sequence block labels out of Mermaid's inline font", () => {
    const out = finishSvg(svgOf(`<text class="loopText" style="font-family: &quot;Google Sans Flex&quot;; font-size: 11.333px; font-weight: 400;">[x]</text>`, "sequence"), "", look)!;
    expect(out).toMatch(/class="loopText[^"]*" style="font-weight: 400;"/);
  });

  it("keeps the accent unique on every paper, and gives many pie slices their own colours", () => {
    for (const o of [{ "paper-bg": "platinum", accent: "graphite" }, {}, { "paper-bg": "glacier", accent: "prussian" }]) {
      const lk = mermaidLook(loadTokens(), resolveOptions(o, {}));
      const v = mermaidConfig(lk).themeVariables as Record<string, string>;
      const pie = Array.from({ length: 8 }, (_, i) => v[`pie${i + 1}`]!.toUpperCase());
      expect(new Set(pie).size, JSON.stringify(o)).toBe(8);
      const lanes = Array.from({ length: 4 }, (_, i) => v[`git${i}`]!.toUpperCase());
      expect(new Set(lanes).size, JSON.stringify(o)).toBe(4);
    }
  });

  it("keeps edge labels at the readable floor on A5", () => {
    const a5 = mermaidLook(loadTokens(), resolveOptions({ "page-size": "A5" }, {}));
    expect(a5.labelSize).toBeGreaterThanOrEqual(loadTokens().mermaid.labelFloorPt);
    expect(a5.fontSize).toBeLessThan(look.fontSize);
  });

  it("scopes filled markers by diagram, so ER crow's feet stay open", () => {
    const css = mermaidCss(look);
    expect(css).toContain(`.marker.er path{fill:none;stroke:${look.k3};}`);
    expect(css).toContain(`.marker.er circle{fill:${look.paper};`);
    expect(css).not.toMatch(/(^|[},])\.marker,/);
    expect(css).toContain(`.flowchart-link.edge-thickness-thick{stroke-width:${pt(look.thickEdgeStroke)}px;}`);
  });

  it("picks each pie label's colour from its slice's luminance", () => {
    for (const light of [look.p21, look.k4, look.cont, look.p7]) expect(labelColourOn(light, look)).toBe(look.k1);
    for (const dark of [look.acc, look.k1, look.k2]) expect(labelColourOn(dark, look)).toBe(look.paper);
    const pie = '<g transform="translate(225,225)"><circle cx="0" cy="0" r="185" class="pieOuterCircle"/>' +
      `<path d="M0,0" fill="${look.acc}" class="pieCircle"/><path d="M0,0" fill="${look.p21}" class="pieCircle"/>` +
      '<text transform="translate(1,1)" class="slice" style="text-anchor: middle;">92%</text>' +
      '<text transform="translate(2,2)" class="slice" style="text-anchor: middle;">8%</text></g>';
    const out = finishSvg(svgOf(pie, "pie"), "", look)!;
    expect(out).toContain(`style="text-anchor: middle;fill:${look.paper};">92%`);
    expect(out).toContain(`style="text-anchor: middle;fill:${look.k1};">8%`);
  });

  it("measures the readable floor against the column the figure sits in", () => {
    expect(lessonLook.columnWidth).toBeLessThan(look.columnWidth);
    const wide = `<svg width="${mm(lessonLook.columnWidth) / (lessonLook.fit.floor - 0.05)}" height="10"></svg>`;
    expect(belowFloor(wide, lessonLook)).toBe(true);
    expect(belowFloor(wide, look)).toBe(false);
    const t = tighterLook(lessonLook);
    expect(t.flowchart.nodeSpacing).toBeCloseTo(lessonLook.flowchart.nodeSpacing * lessonLook.fit.tighten);
    expect(t.flowchart.wrappingWidth).toBe(lessonLook.flowchart.wrappingWidth);
  });

  it("refuses SVGs with HTML labels", () => {
    expect(finishSvg(svgOf("<foreignObject><div>x</div></foreignObject>"), "", look)).toBeNull();
  });

  it("drops the gantt today marker", () => {
    const out = finishSvg(svgOf('<g class="today"><line x1="9" class="today"/></g>', "gantt"), "", look)!;
    expect(out).not.toContain("today");
  });

  it("replaces random git commit ids with stable ones", () => {
    const a = finishSvg(svgOf('<text class="commit-label">0-b790e7e</text>', "gitGraph"), "gitGraph\n  commit", look)!;
    const b = finishSvg(svgOf('<text class="commit-label">0-1f2e3d4</text>', "gitGraph"), "gitGraph\n  commit", look)!;
    expect(a).toBe(b);
    expect(a).toMatch(/>0-[0-9a-f]{4}</);
  });

  it("rewrites tags only, never text, and clamps only rect corners", () => {
    const text = `<text>style="font-family: Comic" font-family="Comic" rx="9" data-points="x"</text>`;
    const out = finishSvg(svgOf(`${text}<ellipse rx="9" ry="9"/><rect rx="9" ry="9"/>`), "", look)!;
    expect(out).toContain(text);
    expect(out).toContain('<ellipse rx="9" ry="9"/>');
    expect(out).toContain(`<rect rx="${pt(look.maxRadius)}" ry="${pt(look.maxRadius)}"/>`);
  });

  it("drops external CSS and links but keeps internal references", () => {
    const body = `<style>@import url(http://x.test/a.css);.a{fill:url('https://x.test/b.png');}.b{fill:url(#g);}</style>` +
      `<image href="http://x.test/i.png"/><rect style="fill:url(//x.test/c.png)"/>`;
    const out = finishSvg(svgOf(body), "", look)!;
    expect(out).not.toMatch(/x\.test|@import/);
    expect(out).toContain("url(#g)");
  });

  it("replaces iconify's random ids with counters", () => {
    const icon = (id: string) => svgOf(`<mask id="IconifyId${id}0"/><g mask="url(#IconifyId${id}0)"/><mask id="IconifyId${id}1"/>`, "architecture");
    const a = finishSvg(icon("19a8f3c2d"), "", look)!;
    expect(a).toBe(finishSvg(icon("2bc04e17f"), "", look));
    expect(a).toContain('id="IconifyId0"');
    expect(a).toContain("url(#IconifyId0)");
    expect(a).toContain('id="IconifyId1"');
  });

  it("converts mm to px", () => {
    expect(mm(25.4)).toBe(96);
  });
});

describe("stableGitIds", () => {
  const src = 'gitGraph\n  commit\n  commit id: "0-release" tag: "2-rc2026x"\n  branch dev\n  commit %% note\n  checkout main\n  merge dev\n';

  it("gives commits and merges without an id a stable one", () => {
    const out = stableGitIds(src);
    expect(out).toBe(stableGitIds(src));
    expect(out).toMatch(/^ {2}commit id: "[0-9a-f]{4}"$/m);
    expect(out).toMatch(/^ {2}commit id: "[0-9a-f]{4}" %% note$/m);
    expect(out).toMatch(/^ {2}merge dev id: "[0-9a-f]{4}"$/m);
    const ids = [...out.matchAll(/id: "([^"]*)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(out).toContain('commit id: "0-release" tag: "2-rc2026x"\n');
  });

  it("leaves other diagrams alone", () => {
    expect(stableGitIds("flowchart LR\n  commit --> B\n")).toBe("flowchart LR\n  commit --> B\n");
  });
});

describe("splitMermaidTitle", () => {
  it("takes the title and keeps the other front matter keys", () => {
    const { title, source } = splitMermaidTitle("---\ntitle: Flow\nconfig:\n  look: classic\n---\nflowchart LR\n  A --> B\n");
    expect(title).toBe("Flow");
    expect(source).toBe("---\nconfig:\n  look: classic\n---\nflowchart LR\n  A --> B\n");
  });

  it("handles CRLF line ends", () => {
    expect(splitMermaidTitle("---\r\ntitle: Flow\r\n---\r\nflowchart LR\r\n")).toEqual({ title: "Flow", source: "flowchart LR\r\n" });
  });

  it("leaves a header without a title in place", () => {
    const src = "---\nconfig:\n  look: classic\n---\nflowchart LR\n";
    expect(splitMermaidTitle(src)).toEqual({ source: src });
  });
});

const FLOW = "flowchart LR\n  A[orders<br>24 M rows] -->|shuffle 1| B[partial]\n  B -->|shuffle 2| C[totals]:::accent\n";
const SEQ = "sequenceDiagram\n  Driver->>Exec 1: launch 116\n  Exec 1-->>Driver: done · 4 s\n  Note over Exec 1: spills 9.1 GB\n";
const render = findMmdc() ? mermaidRenderer() : null;
/** Only the SVGs of a render. */
const svgsOf = (out: Array<Drawing | null>): Array<string | null> => out.map((d) => d?.svg ?? null);
const svgs = async (sources: string[], lk: typeof look): Promise<Array<string | null>> => svgsOf(await render!(sources, lk));

const FIXTURE = fileURLToPath(new URL("fixtures/mermaid-all.md", import.meta.url));
const HOSTILE = fileURLToPath(new URL("fixtures/mermaid-hostile.md", import.meta.url));
const blocksOf = (file: string) => [...readFileSync(file, "utf8").matchAll(/```mermaid\n([\s\S]*?)```/g)].map((m) => splitMermaidTitle(m[1]!).source);
const ARCH = "architecture-beta\n  group api(cloud)[API]\n  service db(database)[Database] in api\n  service server(server)[Server] in api\n  db:L -- R:server\n";
/** Every diagram in the fixture (one per type), plus architecture for its icon ids and a git graph without ids. */
const ALL = [...readFileSync(FIXTURE, "utf8").matchAll(/```mermaid\n([\s\S]*?)```/g)]
  .map((m) => splitMermaidTitle(m[1]!).source)
  .concat(ARCH, "gitGraph\n  commit\n  branch dev\n  commit\n  checkout main\n  merge dev\n");

/** Run `fn` with the OS temp dir pointed at a fresh directory, which Chrome profiles land in. */
async function inFreshTmp<T>(fn: (dir: string) => Promise<T>): Promise<T> {
  await closeMermaidBrowser();
  const dir = mkdtempSync(join(tmpdir(), "mdpdf-test-tmp-"));
  const old = process.env.TMPDIR;
  process.env.TMPDIR = dir;
  try {
    return await fn(dir);
  } finally {
    await closeMermaidBrowser();
    if (old === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = old;
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Live processes whose command line mentions `dir` (Chrome and its helpers carry the profile path). */
function processesIn(dir: string): string[] {
  const paths = [dir, realpathSync(dir)];
  return execFileSync("ps", ["-Aww", "-o", "pid=,command="], { encoding: "utf8" })
    .split("\n")
    .filter((l) => paths.some((p) => l.includes(p)));
}

/** A shell script named mmdc that runs the real one, so the renderer can't load it as a library. */
function binaryOnly(): { bin: string; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), "mdpdf-test-bin-"));
  const bin = join(dir, "mmdc");
  writeFileSync(bin, `#!/bin/sh\nexec "${findMmdc()}" "$@"\n`, { mode: 0o755 });
  return { bin, dir };
}

/** A mermaid renderer that only uses the mmdc binary. */
function withBinary<T>(fn: (r: NonNullable<typeof render>) => Promise<T>): Promise<T> {
  const { bin, dir } = binaryOnly();
  const old = process.env.MDPDF_MMDC;
  process.env.MDPDF_MMDC = bin;
  const r = mermaidRenderer()!;
  if (old === undefined) delete process.env.MDPDF_MMDC;
  else process.env.MDPDF_MMDC = old;
  return fn(r).finally(() => rmSync(dir, { recursive: true, force: true }));
}

describe.skipIf(!render)("mermaid-cli render", () => {
  it("draws the design's diagrams at a readable size", async () => {
    // mermaid-cli 12's defaults (ELK layout, 120 px minimum node width) shrank this text to 3–5 pt.
    for (const note of ["word-counter.md", "spark-skew.md"]) {
      const file = fileURLToPath(new URL(`../design/claude-design/${note}`, import.meta.url));
      for (const flags of [{}, { "page-size": "A5" }]) {
        // The renderer prints its warnings straight to stderr.
        const err = vi.spyOn(console, "error").mockImplementation(() => {});
        try {
          await prepare(file, flags, render!, true);
          const small = err.mock.calls.map((c) => String(c[0])).filter((w) => w.includes("prints at"));
          expect(small, `${note} ${JSON.stringify(flags)}`).toEqual([]);
        } finally {
          err.mockRestore();
        }
      }
    }
  });

  it("draws flowchart and sequence as SVG text, without foreignObject", async () => {
    const [flow, seq] = await svgs([FLOW, SEQ], look);
    for (const svg of [flow, seq]) {
      expect(svg).toBeTruthy();
      expect(svg).toContain("<text");
      expect(svg).not.toContain("<foreignObject");
      expect(svg).toMatch(/^<svg width="[\d.]+" height="[\d.]+"/);
    }
    // `<br>` splits a label into two text rows.
    expect(flow!.match(/text-outer-tspan row/g)!.length).toBeGreaterThanOrEqual(2 + 2);
    expect(flow).toContain("accent");
    expect(seq).not.toContain("actor-bottom");
  });

  it("is byte-identical across runs for every diagram type", async () => {
    const a = await svgs(ALL, look);
    expect(a.every(Boolean)).toBe(true);
    await closeMermaidBrowser();
    const b = await svgs(ALL, look);
    a.forEach((svg, i) => expect(b[i], `diagram ${i + 1}`).toBe(svg));
  });

  it("never clips text, and haloes every floating label with a rect, in any fixture diagram", async () => {
    const all = (await svgs(ALL, look)) as string[];
    for (const [i, svg] of all.entries()) {
      expect(svg, `diagram ${i + 1}`).not.toMatch(/<clipPath|clip-path/);
      expect(svg, `diagram ${i + 1}`).not.toContain("data-halo");
    }
    const [flow, seq, cls, gantt, , , mind, git] = all;
    // A halo rect sits just before its label: in the same group, painted first.
    const haloBefore = (label: string) => new RegExp(`<rect class="halo"[^>]*/><text\\b[^>]*>(?:<tspan\\b[^>]*>)*${label}`);
    expect(flow).toMatch(haloBefore("shuffle 1"));
    expect(seq).toMatch(/<rect class="halo"[^>]*\/><text\b[^>]*class="messageText"[^>]*>done · 41 min</);
    expect(cls).toMatch(/<g class="edgeTerminals"[\s\S]*?class="halo"/);
    expect(cls).toMatch(/<g class="edgeLabel"[\s\S]*?class="halo"/);
    expect(mind).toMatch(/mindmap-node[^"]* leaf"[\s\S]*?class="halo"/);
    expect(git).toMatch(/<rect class="halo"[^>]*\/><text\b[^>]*class="commit-label"[^>]*>e90b</);
    // Outside a bar, a gantt label's halo takes the band's colour, not the paper's.
    expect(gantt).toMatch(/<rect class="halo"[^>]*style="fill:#[0-9A-F]{6}/);
  });

  it("gives each label once in the text a PDF copy would carry", async () => {
    const [flow, seq] = (await svgs([FLOW, SEQ], look)) as string[];
    const texts = (svg: string) => [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, ""));
    for (const label of ["shuffle 1", "shuffle 2"]) expect(texts(flow!).filter((t) => t === label)).toHaveLength(1);
    for (const label of ["launch 116", "done · 4 s"]) expect(texts(seq!).filter((t) => t === label)).toHaveLength(1);
  });

  it("matches every key rewrite on the fixtures, so a Mermaid upgrade can't silently skip one", async () => {
    rewriteHits.clear();
    await svgs([...ALL, ...blocksOf(HOSTILE)], look);
    for (const k of ["liftEdgeLabels", "mindmap", "gantt", "gitIds", "clusterLabels"]) expect(rewriteHits.get(k) ?? 0, k).toBeGreaterThan(0);
  });

  it("compiles every fixture diagram with Typst, Hindi, Kannada and emoji included", async () => {
    const sources = [...ALL, ...blocksOf(HOSTILE)];
    const drawn = await render!(sources, look);
    const dir = mkdtempSync(join(tmpdir(), "mdpdf-test-typst-"));
    try {
      for (const [i, d] of drawn.entries()) {
        expect(d, `diagram ${i + 1}`).toBeTruthy();
        // The SVG must draw on its own (Typst's usvg panics on some text), and the PDF when there is one.
        const files: Array<[string, string]> = [[`d${i}.svg`, "svg"]];
        writeFileSync(join(dir, `d${i}.svg`), d!.svg);
        if (d!.pdf) {
          writeFileSync(join(dir, `d${i}.pdf`), Buffer.from(d!.pdf, "base64"));
          files.push([`d${i}.pdf`, "pdf"]);
        }
        for (const [f, fmt] of files) {
          writeFileSync(join(dir, "doc.typ"), `#set page(width: auto, height: auto, margin: 2pt)\n#image("${f}", format: "${fmt}")\n`);
          execFileSync("typst", ["compile", join(dir, "doc.typ"), join(dir, "doc.pdf"), "--font-path", FONTS_DIR, "--ignore-system-fonts"], { stdio: "pipe" });
        }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("has Chrome draw Hindi and Kannada diagrams as a fixed-size PDF, the same bytes every run", async () => {
    const indic = "flowchart LR\n  A[ब्राह्मी] -->|\"हिंदी लेबल\"| B[\"ಕನ್ನಡ ಪಠ್ಯ\"]\n";
    const [a, latin] = await render!([indic, FLOW], look);
    await closeMermaidBrowser();
    const [b] = await render!([indic], look);
    expect(hasComplexScript(a!.svg)).toBe(true);
    expect(latin!.pdf).toBeUndefined();
    const pdf = Buffer.from(a!.pdf!, "base64").toString("latin1");
    expect(pdf.startsWith("%PDF-")).toBe(true);
    expect(pdf).toContain("/CreationDate (D:20000101000000+00'00')");
    expect(pdf).toMatch(/NotoSansDevanagari/);
    expect(pdf).toMatch(/NotoSansKannada/);
    expect(b!.pdf).toBe(a!.pdf);
  });

  it("gives a Hindi or Kannada diagram a PDF page of its own size, whatever that size is", async () => {
    // Text widths differ by system, so one diagram can miss a size that Chrome rounds up.
    const labels = ["ब्राह्मी", "क", "नमस्ते", "नमस्ते दुनिया", "ಕನ್ನಡ ಪಠ್ಯ ಉದಾಹರಣೆ", "हिंदी में लंबा लेबल यहाँ"];
    const drawn = await render!(labels.map((t) => `flowchart LR\n  A[${t}] --> B[x]\n`), look);
    for (const [i, d] of drawn.entries()) {
      const box = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(Buffer.from(d!.pdf!, "base64").toString("latin1"))!;
      const height = parseFloat(/<svg\b[^>]*\sheight="([\d.]+)"/.exec(d!.svg)![1]!);
      // Chrome writes page sizes in steps of 0.24 pt, so the nearest one is at most 0.12 pt off.
      expect(Math.abs(parseFloat(box[1]!) - svgWidth(d!.svg) * 0.75), `${labels[i]}: width`).toBeLessThan(0.125);
      expect(Math.abs(parseFloat(box[2]!) - height * 0.75), `${labels[i]}: height`).toBeLessThan(0.125);
    }
  });

  it("warns when a diagram still prints below the readable floor, naming its size", async () => {
    const warn = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const lr = "flowchart LR\n  n1[Extract] --> n2[Clean] --> n3[Dedupe] --> n4[Enrich] --> n5[Join] --> n6[Aggregate]\n" +
      "  n6 --> n7[Rank] --> n8[Filter] --> n9[Format] --> n10[Publish] --> n11[Notify] --> n12[Archive]\n";
    const [svg] = await svgs([lr], lessonLook);
    const msgs = warn.mock.calls.map((c) => String(c[0]));
    warn.mockRestore();
    expect(msgs.some((m) => m.includes(`diagram 1 prints at ${printSize(svg!, lessonLook).toFixed(1)} pt; consider TB layout`))).toBe(true);
    expect(TIGHTENS.has("pie")).toBe(false);
    expect(TIGHTENS.has("flowchart-v2")).toBe(true);
  });

  it("re-renders an over-wide flowchart once, tighter, at lesson width", async () => {
    const wide = "flowchart LR\n  A[corpus.txt] --> B[split into<br>byte ranges]\n  B --> C[worker 1]\n  B --> D[worker 2]\n" +
      "  C --> E[sum<br>counters]\n  D --> E\n  E --> F[merge results]\n  F --> G[top k]\n";
    const [loose] = await svgs([wide], { ...lessonLook, fit: { ...lessonLook.fit, floor: 0 } });
    expect(belowFloor(loose!, lessonLook)).toBe(true);
    const [fitted] = await svgs([wide], lessonLook);
    expect(svgWidth(fitted!)).toBeLessThan(svgWidth(loose!));
    const [tight] = await svgs([wide], { ...tighterLook(lessonLook), fit: { ...lessonLook.fit, floor: 0 } });
    expect(fitted).toBe(tight);
    // The author's direction stays: still laid out left to right.
    expect(svgWidth(fitted!)).toBeGreaterThan(parseFloat(/height="([\d.]+)"/.exec(fitted!)![1]!));
  });

  it("keeps ids and tags the source spells out", async () => {
    const [svg] = await svgs(['gitGraph\n  commit id: "0-release"\n  commit tag: "2-rc2026x"\n  commit\n'], look);
    expect(svg).toContain(">0-release<");
    expect(svg).toContain(">2-rc2026x<");
  });

  it("returns null without a warning or a browser for blank blocks", async () => {
    const warn = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await inFreshTmp(async (dir) => {
      expect(await svgs(["", "  \n\t"], look)).toEqual([null, null]);
      expect(readdirSync(dir)).toEqual([]);
    });
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("treats Mermaid's size-limit box as a failure", async () => {
    const warn = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const big = "flowchart LR\n" + Array.from({ length: 2000 }, (_, i) => `  N${i}[node number ${i}] --> N${i + 1}`).join("\n");
    const [svg, good] = await svgs([big, FLOW], look);
    expect(svg).toBeNull();
    expect(good).toContain("<text");
    expect(warn.mock.calls.some((c) => String(c[0]).includes("Mermaid diagram 1 is larger"))).toBe(true);
    warn.mockRestore();
  });

  it("shares one browser across concurrent renders and leaves no Chrome process behind", async () => {
    await inFreshTmp(async (dir) => {
      let seen = 0;
      const poll = setInterval(() => (seen = Math.max(seen, processesIn(dir).length)), 50);
      const docs = await Promise.all(Array.from({ length: 8 }, () => render!([FLOW, SEQ], look)));
      clearInterval(poll);
      expect(docs.flat().every(Boolean)).toBe(true);
      expect(seen).toBeGreaterThan(0);
      expect(readdirSync(dir).filter((f) => f.startsWith("mdpdf-chrome-")).length).toBeLessThanOrEqual(1);
      await closeMermaidBrowser();
      expect(processesIn(dir)).toEqual([]);
      expect(readdirSync(dir)).toEqual([]);
    });
  });

  for (const mode of ["library", "binary"] as const) {
    it(`makes no network request (${mode})`, async () => {
      const hits: string[] = [];
      const server = createServer((req, res) => {
        hits.push(req.url ?? "");
        res.end();
      });
      await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
      const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const warn = vi.spyOn(console, "error").mockImplementation(() => undefined);
      try {
        const img = `flowchart LR\n  A@{ img: "${url}/x.png", label: "pic", pos: "t", w: 60, h: 60 }\n`;
        const css = `%%{init: {"themeCSS": ".node rect{fill:url(${url}/bg.png);}"}}%%\nflowchart LR\n  A --> B\n`;
        const out = svgsOf(mode === "library" ? await render!([img, css], look) : await withBinary((r) => r([img, css], look)));
        expect(hits).toEqual([]);
        for (const svg of out) expect(svg ?? "").not.toContain(url);
        expect(out[1]).toContain("<text");
      } finally {
        warn.mockRestore();
        server.close();
      }
    });

    it(`fails fast with the cause when Chrome can't start (${mode})`, async () => {
      const warn = vi.spyOn(console, "error").mockImplementation(() => undefined);
      const old = process.env.PUPPETEER_EXECUTABLE_PATH;
      await closeMermaidBrowser();
      process.env.PUPPETEER_EXECUTABLE_PATH = "/nonexistent/chrome";
      try {
        const out = mode === "library" ? await render!([FLOW, SEQ, FLOW], look) : await withBinary((r) => r([FLOW, SEQ, FLOW], look));
        expect(out).toEqual([null, null, null]);
        const msgs = warn.mock.calls.map((c) => String(c[0]));
        expect(msgs).toHaveLength(1);
        expect(msgs[0]).toContain("/nonexistent/chrome");
        expect(msgs[0]).not.toMatch(/\n|\bat \S+ \(/);
      } finally {
        if (old === undefined) delete process.env.PUPPETEER_EXECUTABLE_PATH;
        else process.env.PUPPETEER_EXECUTABLE_PATH = old;
        warn.mockRestore();
      }
    });
  }

  it("returns null for a broken diagram and keeps the rest", async () => {
    const warn = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const [bad, good] = await svgs(["flowchart LR\n  A --> (((\n", FLOW], look);
    expect(bad).toBeNull();
    expect(good).toContain("<text");
    expect(warn.mock.calls.some((c) => String(c[0]).includes("Mermaid diagram 1"))).toBe(true);
    warn.mockRestore();
  });
});
