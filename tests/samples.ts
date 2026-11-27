/** Test documents: the design's own Markdown plus the components fixture. */
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DESIGN = join(ROOT, "design", "claude-design");

export const SAMPLES: Record<string, string> = {
  "spark-skew": join(DESIGN, "spark-skew.md"),
  "word-counter": join(DESIGN, "word-counter.md"),
  "tmux-101": join(DESIGN, "tmux-101.md"),
  "guitar-201": join(DESIGN, "guitar-201.md"),
  "essay-scripts": join(DESIGN, "essay-scripts.md"),
  components: join(ROOT, "tests", "fixtures", "vault", "notes", "components.md"),
  "mermaid-all": join(ROOT, "tests", "fixtures", "mermaid-all.md"),
  "mermaid-hostile": join(ROOT, "tests", "fixtures", "mermaid-hostile.md"),
  features: join(ROOT, "tests", "fixtures", "features.md"),
};

/** Every flag value, each changed alone against the defaults. */
export const VARIANTS: Array<Record<string, string | boolean>> = [
  {},
  { type: "lesson" },
  { type: "default" },
  { "paper-bg": "glacier" },
  { "paper-bg": "platinum" },
  { accent: "vermilion" },
  { accent: "prussian" },
  { accent: "graphite" },
  { font: "atkinson" },
  { "page-size": "A5" },
  { "cue-side": "right" },
  { "section-numbers": true },
];
