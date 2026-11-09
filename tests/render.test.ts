import { describe, expect, it } from "vitest";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prepare } from "../src/convert.js";
import { compile } from "../src/render.js";
import { mermaidRenderer } from "../src/prepare/mmdc.js";
import { SAMPLES, VARIANTS } from "./samples.js";

const out = mkdtempSync(join(tmpdir(), "mdpdf-test-"));
const mermaid = mermaidRenderer();

describe.concurrent("every sample renders with every flag value, without Typst warnings", () => {
  for (const [name, path] of Object.entries(SAMPLES)) {
    for (const v of VARIANTS) {
      const label = Object.entries(v).map(([k, x]) => `--${k} ${x}`).join(" ") || "defaults";
      it(`${name} ${label}`, async () => {
        const p = await prepare(path, v, mermaid);
        const file = join(out, `${name}-${label.replace(/\W+/g, "_")}.pdf`);
        const { warnings } = await compile(p.typst, p.root, file);
        expect(warnings).toEqual([]);
        expect(readFileSync(file).subarray(0, 5).toString()).toBe("%PDF-");
      });
    }
  }
});

describe("determinism", () => {
  it("the same input gives the same bytes", async () => {
    const p = await prepare(SAMPLES["word-counter"]!, {}, mermaid);
    const a = join(out, "det-a.pdf");
    const b = join(out, "det-b.pdf");
    await compile(p.typst, p.root, a);
    const q = await prepare(SAMPLES["word-counter"]!, {}, mermaid);
    expect(q.typst).toBe(p.typst);
    await compile(q.typst, q.root, b);
    expect(readFileSync(a).equals(readFileSync(b))).toBe(true);
  });
});
