/**
 * mermaid-cli renderer. Prefers mmdc's exported `renderMermaid` with one
 * browser shared by every render in the process, because that lets the bundled
 * fonts load into each page before Mermaid measures text; mmdc's own
 * `--cssFile` is only attached after layout. Falls back to running the mmdc
 * binary once per document.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import type { Drawing, MermaidLook, Renderer } from "./mermaid.js";
import {
  applyHalos, belowFloor, HALO_MARK as HALO_ATTR, diagramKind, finishSvg, mermaidConfig, printSize, stableGitIds, svgWidth, tighterLook, TIGHTENS, type Halo,
} from "./mermaid-theme.js";
import { FONTS_DIR } from "../paths.js";

const MAC_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RENDER_TIMEOUT_MS = 60_000;
/** How long a SIGTERMed mmdc gets to close its Chrome before SIGKILL. */
const KILL_GRACE_MS = 3_000;
const CLOSE_TIMEOUT_MS = 5_000;
const PROBE_TIMEOUT_MS = 5_000;
/** Back-to-back renders (one per document) reuse the browser if they start within this. */
const IDLE_CLOSE_MS = 100;
const MAX_PAGES = 4;
/** Prefix of each Chrome profile directory under the OS temp dir. */
export const PROFILE_PREFIX = "mdpdf-chrome-";
const INTERCEPT_ORIGIN = "https://mermaid-cli-intercept.invalid/";
const OVERSIZE = "Maximum text size in diagram exceeded";

const CHROME_ARGS = [
  "--no-sandbox",
  // The crash reporter starts a crashpad handler that outlives Chrome and keeps Node alive through its stderr.
  "--disable-crash-reporter",
  "--disable-breakpad",
  "--no-first-run",
  "--no-default-browser-check",
  // Diagrams draw offline: no host resolves, IP literals included. mmdc's own module
  // requests never reach the resolver; it answers them through request interception.
  "--host-resolver-rules=MAP * ~NOTFOUND",
];

/** Print a non-fatal warning to stderr. */
function warn(msg: string): void {
  console.error(`mdpdf: warning: ${msg}`);
}

/** Chrome failed as a whole (launch, crash, hang); every remaining diagram would fail the same way. */
class BrowserError extends Error {}

/** `MDPDF_MMDC`, else the first executable `mmdc` on PATH. */
export function findMmdc(): string | null {
  const env = process.env.MDPDF_MMDC;
  if (env) return existsSync(env) ? env : null;
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (!dir) continue;
    const p = join(dir, "mmdc");
    try {
      if (statSync(p).isFile()) return p;
    } catch {
      // not in this directory
    }
  }
  return null;
}

/**
 * Puppeteer launch options: a throwaway profile, no crash reporter, no network.
 * `shell` is puppeteer's chrome-headless-shell, used when it is installed.
 */
function puppeteerOptions(profile: string, shell?: string): Record<string, unknown> {
  const exe = process.env.PUPPETEER_EXECUTABLE_PATH || shell || (existsSync(MAC_CHROME) ? MAC_CHROME : undefined);
  return { headless: "shell", args: CHROME_ARGS, userDataDir: profile, ...(exe ? { executablePath: exe } : {}) };
}

interface Face { family: string; weight: number; data: string; unicodeRange?: string }

/**
 * Hindi and Kannada: the scripts in scope that Typst's SVG text can't shape
 * (Devanagari with its extended and Vedic blocks, and Kannada). A diagram with
 * any of them is drawn by Chrome.
 */
const COMPLEX_RANGES: Array<[number, number]> = [[0x0900, 0x097f], [0x0c80, 0x0cff], [0x1cd0, 0x1cff], [0xa8e0, 0xa8ff], [0x11b00, 0x11b5f]];
const COMPLEX = new RegExp(`[${COMPLEX_RANGES.map(([a, b]) => `\\u{${a.toString(16)}}-\\u{${b.toString(16)}}`).join("")}]`, "u");
/** The faces that cover those scripts, from fonts/. */
const COMPLEX_FONTS = ["noto-sans-devanagari", "noto-sans-kannada"];

/** Whether an SVG's text (not its markup or styles) holds Hindi or Kannada. */
export function hasComplexScript(svg: string): boolean {
  return COMPLEX.test(svg.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, ""));
}

const WEIGHTS: Record<string, number> = { Light: 300, Regular: 400, Medium: 500, SemiBold: 600, Bold: 700 };

/** Upright TTFs in fonts/<dir>/, as faces of `family`. */
function facesIn(dir: string, family: string, unicodeRange?: string): Face[] {
  const path = join(FONTS_DIR, dir);
  if (!existsSync(path)) return [];
  return readdirSync(path).flatMap((f) => {
    const w = WEIGHTS[/-(\w+)\.ttf$/.exec(f)?.[1] ?? ""];
    return w ? [{ family, weight: w, data: readFileSync(join(path, f)).toString("base64"), ...(unicodeRange ? { unicodeRange } : {}) }] : [];
  });
}

/**
 * Upright TTFs for the look's two families, from fonts/<kebab-name>/. With
 * `complex`, the Noto Devanagari and Kannada faces join both families for
 * their scripts only, so Mermaid measures those letters with the faces that
 * print them rather than whatever the system falls back to.
 */
function fontFaces(look: MermaidLook, complex = false): Face[] {
  const range = COMPLEX_RANGES.map(([a, b]) => `U+${a.toString(16)}-${b.toString(16)}`).join(", ");
  return [...new Set([look.textFont, look.monoFont])].flatMap((family) => [
    ...facesIn(family.toLowerCase().replace(/ /g, "-"), family),
    ...(complex ? COMPLEX_FONTS.flatMap((d) => facesIn(d, family, range)) : []),
  ]);
}

/** Runs before any page script, so mmdc's `document.fonts` wait covers these faces. */
function installFonts(faces: Face[]): void {
  for (const f of faces) {
    const bin = Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0));
    const desc = { weight: String(f.weight), ...(f.unicodeRange ? { unicodeRange: f.unicodeRange } : {}) };
    (document as unknown as { fonts: Set<unknown> }).fonts.add(new FontFace(f.family, bin, desc));
  }
}
declare const document: unknown;
declare const FontFace: new (family: string, data: Uint8Array, desc: { weight: string; unicodeRange?: string }) => unknown;

/**
 * In the page: for each label marked for a halo, its text box (in its own
 * coordinates) and the colour painted under its centre, by compositing every
 * filled shape drawn before it that covers that point. Shapes in the label's
 * own group (Mermaid's label box) don't count. Plain JavaScript source, because
 * tsx would wrap named inner functions in a helper the page doesn't have.
 */
const MEASURE_HALOS = `(mark, paper) => {
  const rgb = function (c) {
    const m = /rgba?\\(([^)]+)\\)/.exec(c || "");
    if (!m) return null;
    const v = m[1].split(/[\\s,/]+/).filter(Boolean).map(Number);
    return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1];
  };
  let under0 = [1, 3, 5].map(function (i) { return parseInt(paper.slice(i, i + 2), 16); });
  const shapes = [...document.querySelectorAll("rect, path, polygon, circle, ellipse")].filter(function (e) { return !e.closest("defs, marker, clipPath, mask, pattern"); });
  return [...document.querySelectorAll("text[" + mark + "]")].map(function (t) {
    const b = t.getBBox();
    if (!(b.width > 0 && b.height > 0)) return null;
    const r = t.getBoundingClientRect();
    const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    const own = t.closest(".label, .edgeLabel, .cluster-label");
    let under = under0;
    for (const s of shapes) {
      // 4 = DOCUMENT_POSITION_FOLLOWING: the label is painted after this shape.
      if (!(s.compareDocumentPosition(t) & 4) || (own && own.contains(s))) continue;
      const cs = getComputedStyle(s);
      const c = rgb(cs.fill);
      if (!c || cs.visibility === "hidden" || cs.display === "none") continue;
      const a = c[3] * Number(cs.opacity || 1) * Number(cs.fillOpacity || 1);
      if (a < 0.05) continue;
      const q = s.getBoundingClientRect();
      if (cx < q.left || cx > q.right || cy < q.top || cy > q.bottom) continue;
      under = under.map(function (u, i) { return u * (1 - a) + c[i] * a; });
    }
    const hex = "#" + under.map(function (n) { return Math.round(n).toString(16).padStart(2, "0"); }).join("").toUpperCase();
    return { x: b.x, y: b.y, width: b.width, height: b.height, fill: hex };
  });
}`;

/** In the page: wait until every face has loaded. */
const FONTS_LOADED = `Promise.all([...document.fonts].map(function (f) { return f.load(); })).then(function () { return document.fonts.ready; }).then(function () { return true; })`;

type RenderMermaid = (
  browser: unknown, definition: string, format: "svg",
  opts: { mermaidConfig: Record<string, unknown>; backgroundColor: string; viewport: { width: number; height: number; deviceScaleFactor: number } },
) => Promise<{ data: Uint8Array }>;

interface Library {
  renderMermaid: RenderMermaid;
  launch: (opts: Record<string, unknown>) => Promise<Browser>;
  /** chrome-headless-shell from puppeteer's cache, if installed. */
  shell?: string;
}
interface Request { url(): string; abort(): Promise<void> }
interface Page {
  evaluateOnNewDocument(fn: (faces: Face[]) => void, faces: Face[]): Promise<unknown>;
  evaluate(fn: string | ((...args: never[]) => unknown), ...args: unknown[]): Promise<unknown>;
  setContent(html: string): Promise<void>;
  pdf(opts: Record<string, unknown>): Promise<Uint8Array>;
  close(): Promise<void>;
  on(event: string, handler: (arg: never) => unknown): unknown;
}
interface Browser {
  newPage(): Promise<Page>;
  close(): Promise<void>;
  version(): Promise<string>;
  process(): ChildProcess | null;
  readonly connected: boolean;
}

/** mmdc's package next to the resolved binary, or null if it isn't the npm install. */
async function loadLibrary(bin: string): Promise<Library | null> {
  try {
    const index = join(dirname(realpathSync(bin)), "index.js");
    if (!existsSync(index)) return null;
    const mod = (await import(pathToFileURL(index).href)) as { renderMermaid?: RenderMermaid };
    type Puppeteer = { launch?: Library["launch"]; executablePath?: (o: Record<string, unknown>) => string };
    const pp = (await import(pathToFileURL(createRequire(index).resolve("puppeteer")).href)) as Puppeteer & { default?: Puppeteer };
    const api = pp.default ?? pp;
    if (!mod.renderMermaid || !api.launch) return null;
    let shell: string | undefined;
    try {
      shell = api.executablePath?.({ headless: "shell" });
    } catch {
      // not in puppeteer's cache
    }
    return { renderMermaid: mod.renderMermaid, launch: api.launch.bind(api), shell: typeof shell === "string" && existsSync(shell) ? shell : undefined };
  } catch {
    return null;
  }
}

/** Reject with "<what> timed out" if `p` hasn't settled within `ms`. */
function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let t: NodeJS.Timeout;
  return Promise.race([
    p.finally(() => clearTimeout(t)),
    new Promise<T>((_, reject) => (t = setTimeout(() => reject(new Error(`${what} timed out`)), ms))),
  ]);
}

// One browser per process, shared by every render() and closed once the last user is idle.
interface Shared { browser: Promise<Browser>; profile: string; proc?: ChildProcess | null }
let shared: Shared | null = null;
let users = 0;
let idleTimer: NodeJS.Timeout | undefined;
let closing: Promise<void> = Promise.resolve();
const live = new Set<Shared>();
let exitHooked = false;

/** Remove a profile directory and forget its browser. */
function forget(s: Shared): void {
  live.delete(s);
  // A just-killed Chrome can still be writing its profile; retry, then leave it to the OS temp cleaner.
  try {
    rmSync(s.profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  } catch {
    // a leftover temp folder is harmless
  }
}

/** On exit (the CLI calls process.exit) kill any browser still open, then drop its profile. */
function onExit(): void {
  for (const s of live) {
    s.proc?.kill("SIGKILL");
    forget(s);
  }
}

/** Launch a browser with a fresh profile. */
function start(lib: Library): Shared {
  if (!exitHooked) {
    exitHooked = true;
    process.on("exit", onExit);
  }
  const profile = mkdtempSync(join(tmpdir(), PROFILE_PREFIX));
  const s: Shared = { profile, browser: lib.launch(puppeteerOptions(profile, lib.shell)) };
  live.add(s);
  s.browser.then(
    (b) => (s.proc = b.process()),
    () => {
      if (shared === s) shared = null;
      forget(s);
    },
  );
  return s;
}

/** Close a browser, killing it if it won't close, and remove its profile. */
async function stop(s: Shared): Promise<void> {
  const b = await s.browser.catch(() => null);
  if (b) {
    await withTimeout(b.close(), CLOSE_TIMEOUT_MS, "closing Chrome").catch(() => {
      b.process()?.kill("SIGKILL");
    });
  }
  forget(s);
}

/** Retire the shared browser now (if it is `b`, or unconditionally without `b`). */
function retire(b?: Browser): void {
  const s = shared;
  if (!s) return;
  if (b) {
    void s.browser.then((x) => {
      if (x === b && shared === s) {
        shared = null;
        closing = Promise.all([closing, stop(s)]).then(() => undefined);
      }
    }, () => undefined);
    return;
  }
  shared = null;
  closing = Promise.all([closing, stop(s)]).then(() => undefined);
}

/** The shared browser, launched or relaunched as needed. Pair with release(). */
async function acquire(lib: Library): Promise<Browser> {
  users++;
  clearTimeout(idleTimer);
  try {
    await closing;
    for (let attempt = 0; attempt < 2; attempt++) {
      const s = (shared ??= start(lib));
      const b = await s.browser;
      if (b.connected) return b;
      if (shared === s) retire();
      await closing;
    }
    throw new Error("Chrome disconnected right after launch");
  } catch (e) {
    release();
    throw new BrowserError(errorCause(e));
  }
}

/** Give back the shared browser; the last user closes it after a short idle. */
function release(): void {
  if (--users > 0) return;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (users === 0) retire();
  }, IDLE_CLOSE_MS);
}

/** Close the shared browser now if nothing is using it, and wait for every close to finish. */
export async function closeMermaidBrowser(): Promise<void> {
  clearTimeout(idleTimer);
  if (users === 0) retire();
  await closing;
}

let activePages = 0;
const waitingPages: Array<() => void> = [];

/** Run `fn` once fewer than MAX_PAGES pages are open in this process. */
async function pageSlot<T>(fn: () => Promise<T>): Promise<T> {
  while (activePages >= MAX_PAGES) await new Promise<void>((r) => waitingPages.push(r));
  activePages++;
  try {
    return await fn();
  } finally {
    activePages--;
    waitingPages.shift()?.();
  }
}

/** Requests a diagram may make: mmdc's own module loads and local documents. */
const allowed = (url: string): boolean => url.startsWith(INTERCEPT_ORIGIN) || /^(file|data|blob|about):/.test(url);

/**
 * The page with mmdc's request handler wrapped so anything off the machine is
 * aborted, and its console forwarding dropped (failed loads would print there).
 */
function offline(page: Page): Page {
  return new Proxy(page, {
    get(target, prop) {
      if (prop === "on") {
        return (event: string, handler: (arg: never) => unknown) => {
          if (event === "console") return target;
          if (event !== "request") return target.on(event, handler);
          return target.on(event, ((r: Request) =>
            allowed(r.url()) ? (handler as (r: Request) => unknown)(r) : r.abort().catch(() => undefined)) as (arg: never) => unknown);
        };
      }
      const v = Reflect.get(target, prop, target) as unknown;
      return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(target) : v;
    },
  });
}

/** Whether Chrome still answers. */
async function responsive(b: Browser): Promise<boolean> {
  if (!b.connected) return false;
  return withTimeout(b.version(), PROBE_TIMEOUT_MS, "Chrome probe").then(() => true, () => false);
}

interface Item { index: number; source: string }

/** A PDF date stamp; Chrome writes the time of printing, which would change every build. */
const FIXED_DATE = "D:20000101000000+00'00'";

/**
 * A length in px as the inches to ask Chrome for. Chrome rounds a page up to
 * whole points, so 164 pt, which is 218.667 px and a hair over, came out as 165.
 */
const pageInches = (px: number): string => `${(px * 0.75 - 0.001) / 72}in`;

/**
 * Chrome's one-page PDF of a finished SVG, sized to it, with its date
 * stamps fixed so the bytes repeat. Base64, for the Typst source.
 */
async function drawPdf(page: Page, svg: string): Promise<string> {
  const w = svgWidth(svg);
  const h = parseFloat(/<svg\b[^>]*\sheight="([\d.]+)"/.exec(svg)?.[1] ?? "0");
  await page.setContent(`<!doctype html><style>@page{size:${w}px ${h}px;margin:0}html,body{margin:0;padding:0;background:transparent}svg{display:block}</style>${svg}`);
  await page.evaluate(FONTS_LOADED);
  const pdf = Buffer.from(await page.pdf({ width: pageInches(w), height: pageInches(h), printBackground: true, omitBackground: true, pageRanges: "1", margin: { top: 0, right: 0, bottom: 0, left: 0 } }));
  // Same-length stamps, so the xref offsets stay valid.
  const fixed = pdf.toString("latin1").replace(/\/(CreationDate|ModDate) \((D:[^)]*)\)/g, (m, k: string, d: string) =>
    d.length === FIXED_DATE.length ? `/${k} (${FIXED_DATE})` : m);
  return Buffer.from(fixed, "latin1").toString("base64");
}

/**
 * Measure the halos of a finished SVG in a page with its fonts, and for Hindi
 * or Kannada text also have Chrome draw it as PDF: Typst's SVG text misshapes
 * those scripts, and Chrome's text matches Mermaid's own measurements.
 */
async function postProcess(browser: Browser, svg: string, look: MermaidLook, faces: Face[]): Promise<Drawing> {
  const page = await browser.newPage();
  try {
    await page.setContent(`<!doctype html><style>html,body{margin:0}</style>${svg}`);
    await page.evaluate(installFonts, faces);
    await page.evaluate(FONTS_LOADED);
    const halos = (await page.evaluate(`(${MEASURE_HALOS})(${JSON.stringify(HALO_ATTR)}, ${JSON.stringify(look.paper)})`)) as Array<Halo | null>;
    const done = applyHalos(svg, halos, look);
    return hasComplexScript(done) ? { svg: done, pdf: await drawPdf(page, done) } : { svg: done };
  } finally {
    await page.close().catch(() => undefined);
  }
}

/** Render with the shared browser; throws BrowserError if Chrome fails as a whole. */
async function renderWithLibrary(lib: Library, items: Item[], look: MermaidLook): Promise<Array<Drawing | null>> {
  const config = mermaidConfig(look);
  const plain = fontFaces(look);
  const complex = items.some((it) => COMPLEX.test(it.source)) ? fontFaces(look, true) : plain;
  const browser = await acquire(lib);
  let broken: (e: BrowserError) => void = () => undefined;
  const dead = new Promise<never>((_, reject) => (broken = reject));
  dead.catch(() => undefined);
  // mmdc opens a fresh page per diagram; hand it pages that already have the fonts.
  const withFonts = (faces: Face[]) => ({
    newPage: async () => {
      const page = await browser.newPage();
      await page.evaluateOnNewDocument(installFonts, faces);
      return offline(page);
    },
  });
  const one = async ({ index, source }: Item): Promise<Drawing | null> => {
    const faces = COMPLEX.test(source) ? complex : plain;
    try {
      return await Promise.race([
        pageSlot(async () => {
          const { data } = await withTimeout(
            lib.renderMermaid(withFonts(faces), source, "svg", {
              mermaidConfig: config,
              backgroundColor: "transparent",
              viewport: { width: 1200, height: 800, deviceScaleFactor: 1 },
            }),
            RENDER_TIMEOUT_MS,
            "mermaid render",
          );
          const svg = finish(new TextDecoder().decode(data), source, look, index);
          return svg === null ? null : await withTimeout(postProcess(browser, svg, look, faces), RENDER_TIMEOUT_MS, "diagram finishing");
        }),
        dead,
      ]);
    } catch (e) {
      if (e instanceof BrowserError) throw e;
      if (!(await responsive(browser))) {
        const err = new BrowserError(`Chrome stopped responding: ${errorCause(e)}`);
        broken(err);
        throw err;
      }
      return fail(index, errorCause(e));
    }
  };
  try {
    return await Promise.all(items.map(one));
  } catch (e) {
    retire(browser);
    throw e;
  } finally {
    release();
  }
}

/** Run mmdc; on timeout SIGTERM it (so it can close Chrome), then SIGKILL after a grace period. */
function run(bin: string, args: string[]): Promise<{ code: number; stderr: string; timedOut: boolean }> {
  return new Promise((resolve) => {
    const child = spawn(bin, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    let timedOut = false;
    let kill: NodeJS.Timeout | undefined;
    const t = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      kill = setTimeout(() => child.kill("SIGKILL"), KILL_GRACE_MS);
    }, RENDER_TIMEOUT_MS);
    const done = (code: number, err?: string) => {
      clearTimeout(t);
      clearTimeout(kill);
      resolve({ code, stderr: err ?? stderr, timedOut });
    };
    child.stderr.on("data", (d: Buffer) => (stderr += d.toString()));
    child.on("error", (e) => done(-1, e.message));
    child.on("close", (code) => done(code ?? -1));
  });
}

/** mmdc stderr that means Chrome itself failed, not one diagram. */
const LAUNCH_ERROR = /Failed to launch|Could not find (Chrome|Chromium|expected browser)|Browser was not found|WS endpoint|Target closed|Protocol error|ECONNREFUSED|spawn \S+ ENOENT/i;

/**
 * Binary fallback: all diagrams in one Markdown input (one browser start). If
 * that run fails for a diagram's sake, retry one by one so a single bad diagram
 * only loses itself; if Chrome failed, stop. Chrome measures with system fonts
 * here, so a sans-serif fallback stands in.
 */
async function renderWithBinary(bin: string, items: Item[], look: MermaidLook): Promise<Array<Drawing | null>> {
  const dir = mkdtempSync(join(tmpdir(), "mdpdf-mmdc-"));
  try {
    const config = mermaidConfig(look);
    const tv = config.themeVariables as Record<string, unknown>;
    const measured = { ...config, fontFamily: `${config.fontFamily}, sans-serif`, themeVariables: { ...tv, fontFamily: `${tv.fontFamily}, sans-serif` } };
    writeFileSync(join(dir, "config.json"), JSON.stringify(measured));
    writeFileSync(join(dir, "puppeteer.json"), JSON.stringify(puppeteerOptions(join(dir, "profile"))));
    const common = ["-c", join(dir, "config.json"), "-p", join(dir, "puppeteer.json"), "-b", "transparent", "-q"];
    const browserFailed = (r: { stderr: string; timedOut: boolean }): BrowserError | null =>
      r.timedOut ? new BrowserError("mmdc timed out") : LAUNCH_ERROR.test(r.stderr) ? new BrowserError(stderrCause(r.stderr)) : null;

    const md = items.map((it) => "```mermaid\n" + it.source.replace(/\n?$/, "\n") + "```\n").join("\n");
    writeFileSync(join(dir, "all.md"), md);
    const batch = await run(bin, ["-i", join(dir, "all.md"), "-o", join(dir, "all.md"), ...common]);
    const read = (f: string): string | null => (existsSync(f) ? readFileSync(f, "utf8") : null);
    if (batch.code === 0 && items.every((_, i) => existsSync(join(dir, `all-${i + 1}.svg`)))) {
      return items.map((it, i) => bare(finish(read(join(dir, `all-${i + 1}.svg`))!, it.source, look, it.index), look, it.index));
    }
    const fatal = browserFailed(batch);
    if (fatal) throw fatal;
    const out: Array<Drawing | null> = [];
    for (const [i, it] of items.entries()) {
      const input = join(dir, `d${i + 1}.mmd`);
      const output = join(dir, `d${i + 1}.svg`);
      writeFileSync(input, it.source);
      const r = await run(bin, ["-i", input, "-o", output, ...common]);
      const again = browserFailed(r);
      if (again) throw again;
      const svg = r.code === 0 ? read(output) : null;
      out.push(svg ? bare(finish(svg, it.source, look, it.index), look, it.index) : fail(it.index, stderrCause(r.stderr) || `mmdc exited with ${r.code}`));
    }
    return out;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Non-empty lines without ANSI colour codes. */
const clean = (s: string): string[] => s.split("\n").map((l) => l.replace(/\x1b\[[0-9;]*m/g, "").trim()).filter(Boolean);
/** A line without its leading `Error: `. */
const stripError = (l: string): string => l.replace(/^Error:\s*/, "");

/** The cause in mmdc's stderr: its last `Error…` line, else its last line that isn't a stack frame. */
function stderrCause(s: string): string {
  const lines = clean(s);
  const err = lines.filter((l) => /^\w*Error\b/.test(l)).pop();
  return stripError(err ?? lines.filter((l) => !l.startsWith("at ")).pop() ?? "");
}

/** The cause of a thrown error: the first line of its message, never its stack. */
function errorCause(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  return stripError(clean(msg).find((l) => !l.startsWith("at ")) ?? "unknown error");
}

/** Clean a rendered SVG; null (with a warning) when Typst can't draw it or Mermaid drew its size-limit box. */
function finish(svg: string, source: string, look: MermaidLook, i: number): string | null {
  // Mermaid swaps an oversize diagram for a one-node flowchart whose label wraps into tspans.
  const squash = (s: string): string => s.replace(/\s+/g, "");
  const text = squash(svg.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, ""));
  if (text.includes(squash(OVERSIZE)) && !squash(source).includes(squash(OVERSIZE))) {
    warn(`Mermaid diagram ${i + 1} is larger than Mermaid's maximum text size; printing it as code`);
    return null;
  }
  const done = finishSvg(svg, source, look);
  if (done === null) warn(`Mermaid diagram ${i + 1} uses HTML labels Typst can't draw; printing it as code`);
  return done;
}

/**
 * A finished SVG as drawn by the mmdc binary: no page to measure halos or print
 * a PDF in, so labels go without halos, and Hindi or Kannada stays Typst's to shape.
 */
function bare(svg: string | null, look: MermaidLook, i: number): Drawing | null {
  if (svg === null) return null;
  if (hasComplexScript(svg)) warn(`Mermaid diagram ${i + 1} has Hindi or Kannada text, which only mermaid-cli's library can draw; it may print misshapen`);
  return { svg: applyHalos(svg, null, look) };
}

/** Warn that diagram `i` failed, with its cause. */
function fail(i: number, cause: string): null {
  warn(`Mermaid diagram ${i + 1} failed to render (${cause}); printing it as code`);
  return null;
}

/** The mermaid-cli major versions the SVG rewrites are tested against. */
const MMDC_MAJORS = [11, 12];
let versionChecked = false;

/** Warn once per process if mmdc isn't the major version the SVG rewrites expect. */
function checkVersion(bin: string): void {
  if (versionChecked) return;
  versionChecked = true;
  try {
    const pkg = JSON.parse(readFileSync(join(dirname(realpathSync(bin)), "..", "package.json"), "utf8")) as { name?: string; version?: string };
    const major = Number(/^(\d+)\./.exec(pkg.version ?? "")?.[1]);
    if (pkg.name === "@mermaid-js/mermaid-cli" && !MMDC_MAJORS.includes(major)) {
      warn(`mermaid-cli ${pkg.version} found; diagrams are tuned for ${MMDC_MAJORS.join(".x and ")}.x and may print unstyled or misplaced`);
    }
  } catch {
    // not the npm package layout; nothing to compare
  }
}

/** A Renderer backed by mermaid-cli, or null when mmdc isn't installed. */
export function mermaidRenderer(): Renderer | null {
  const bin = findMmdc();
  if (!bin) return null;
  let lib: Promise<Library | null> | undefined;
  return async (sources, look) => {
    const out: Array<Drawing | null> = sources.map(() => null);
    // Blank blocks have nothing to draw; they print as (empty) code without a warning.
    const items = sources.flatMap((s, index) => (s.trim() ? [{ index, source: stableGitIds(s) }] : []));
    if (!items.length) return out;
    checkVersion(bin);
    try {
      const l = await (lib ??= loadLibrary(bin));
      const draw = (its: Item[], lk: MermaidLook) => (l ? renderWithLibrary(l, its, lk) : renderWithBinary(bin, its, lk));
      const drawn = await draw(items, look);
      // A diagram the column would shrink below the readable floor gets one more
      // try with tighter spacing, if its type has spacing to give; the narrower
      // drawing wins. Direction never changes.
      const wide = items.flatMap((_, i) => {
        const d = drawn[i];
        return d && belowFloor(d.svg, look) && TIGHTENS.has(diagramKind(d.svg)) ? [i] : [];
      });
      if (wide.length) {
        const again = await draw(wide.map((i) => items[i]!), tighterLook(look));
        wide.forEach((i, k) => {
          const d = again[k];
          if (d && svgWidth(d.svg) < svgWidth(drawn[i]!.svg)) drawn[i] = d;
        });
      }
      items.forEach((it, i) => {
        const d = drawn[i];
        out[it.index] = d ?? null;
        if (d && belowFloor(d.svg, look)) {
          const hint = diagramKind(d.svg) === "flowchart-v2" ? "consider TB layout or fewer nodes" : "consider splitting it or fewer items";
          warn(`Mermaid diagram ${it.index + 1} prints at ${printSize(d.svg, look).toFixed(1)} pt; ${hint}`);
        }
      });
    } catch (e) {
      warn(`Mermaid rendering failed (${errorCause(e)}); printing diagrams as code`);
    }
    return out;
  };
}
