import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { OUTPUTS } from "../scripts/gen-tokens.js";
import { loadTokens, resolveTheme, toTypst } from "../src/theme.js";
import { resolveOptions } from "../src/options.js";

const root = new URL("..", import.meta.url);

describe("tokens", () => {
  // The type-check covers fixed paths; these cover lookups by a name held in a token.
  it("names that tokens look up by string resolve", () => {
    const t = loadTokens();
    const advance = t.fonts.monoAdvanceEm as Record<string, number>;
    for (const set of ["google", "atkinson"] as const) expect(advance[t.fonts[set].mono], set).toBeGreaterThan(0);
    for (const paper of Object.values(t.paper)) {
      for (const ref of JSON.stringify(t).match(/"paper\.\w+"/g) ?? []) expect(paper, ref).toHaveProperty(ref.slice(7, -1));
    }
    expect(["short", "hide"]).toContain(t.mermaid.gitGraph.autoIds);
  });

  it("derived files are up to date (run npm run tokens)", () => {
    for (const [file, make] of Object.entries(OUTPUTS)) {
      expect(readFileSync(fileURLToPath(new URL(file, root)), "utf8")).toBe(make());
    }
  });

  it("the template hard-codes no colour", () => {
    const lib = readFileSync(fileURLToPath(new URL("typst/packages/local/mdpdf/0.1.0/lib.typ", root)), "utf8");
    // Any colour constructor, a hex literal, or one of Typst's named colours.
    const code = lib.replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/\b(?:rgb|luma|cmyk|oklab|oklch|color\.(?:linear-rgb|hsl|hsv))\(|#[0-9A-Fa-f]{3,8}\b/);
    expect(code).not.toMatch(/(?<![\w.-])(?:black|gray|silver|white|navy|blue|aqua|teal|eastern|purple|fuchsia|maroon|red|orange|yellow|olive|green|lime)(?![\w-])(?!\s*:)/);
  });

  it("resolves graphite containers from the paper", () => {
    const tokens = loadTokens();
    const th = resolveTheme(tokens, resolveOptions({ "paper-bg": "glacier", accent: "graphite" }, {}));
    expect(toTypst(th)).toContain(`cont: rgb("${tokens.paper.glacier.p10}")`);
  });

  it("scales type and space for A5", () => {
    const tokens = loadTokens();
    const a4 = toTypst(resolveTheme(tokens, resolveOptions({}, {})));
    const a5 = toTypst(resolveTheme(tokens, resolveOptions({ "page-size": "A5" }, {})));
    expect(a4).toMatch(/body: \(\n\s+size: 10\.5pt/);
    expect(a5).toMatch(/body: \(\n\s+size: 9\.45pt/);
  });
});
