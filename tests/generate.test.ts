import { describe, expect, it } from "vitest";
import { prepare } from "../src/convert.js";
import { SAMPLES } from "./samples.js";

// Snapshots of the generated Typst, drawn without Mermaid so they don't depend on mmdc.
describe("generated Typst", () => {
  for (const [name, path] of Object.entries(SAMPLES)) {
    it(name, async () => {
      const { typst } = await prepare(path, {}, null);
      await expect(typst).toMatchFileSnapshot(`__snapshots__/${name}.typ`);
    });
  }
});
