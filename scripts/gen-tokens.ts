/**
 * Generates the files derived from tokens/tokens.json so no design value is copied
 * by hand: tokens/tokens.css (CSS variables for the future HTML output) and the
 * template's syntax theme. Run `npm run tokens`; tests fail when these are stale.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("..", import.meta.url);
const path = (p: string) => fileURLToPath(new URL(p, root));
const HEADER = "Generated from tokens/tokens.json by scripts/gen-tokens.ts. Do not edit.";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const t: any = JSON.parse(readFileSync(path("tokens/tokens.json"), "utf8"));
const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());

export function css(): string {
  const lines = [`/* ${HEADER} */`, ":root {"];
  for (const [k, v] of Object.entries(t.ink as Record<string, string>)) lines.push(`  --${k}: ${v};`);
  for (const [name, r] of Object.entries(t.type as Record<string, { size?: number; leading?: number; weight?: number; tracking?: number }>)) {
    if (typeof r !== "object" || r.size === undefined) continue;
    lines.push(`  --type-${kebab(name)}-size: ${r.size}pt;`, `  --type-${kebab(name)}-leading: ${r.leading}pt;`);
    if (r.weight) lines.push(`  --type-${kebab(name)}-weight: ${r.weight};`);
    if (r.tracking) lines.push(`  --type-${kebab(name)}-tracking: ${r.tracking}em;`);
  }
  lines.push("}");
  for (const [paper, p] of Object.entries(t.paper as Record<string, Record<string, string>>)) {
    lines.push(`[data-paper="${paper}"] {`);
    for (const [k, v] of Object.entries(p)) lines.push(`  --${k === "base" ? "paper" : k}: ${v};`);
    lines.push("}");
  }
  for (const [accent, a] of Object.entries(t.accent as Record<string, Record<string, string>>)) {
    lines.push(`[data-accent="${accent}"] {`);
    for (const [k, v] of Object.entries(a)) lines.push(`  --${kebab(k)}: ${v.startsWith("paper.") ? `var(--${v.slice(6)})` : v};`);
    lines.push("}");
  }
  return lines.join("\n") + "\n";
}

export function tmTheme(): string {
  const ink = t.ink as Record<string, string>;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<!-- ${HEADER} Strings k2, comments k3 italic, all else k0. -->
<plist version="1.0">
<dict>
  <key>name</key><string>mdpdf</string>
  <key>settings</key>
  <array>
    <dict><key>settings</key><dict><key>foreground</key><string>${ink.k0}</string></dict></dict>
    <dict>
      <key>scope</key><string>string, string.quoted, punctuation.definition.string</string>
      <key>settings</key><dict><key>foreground</key><string>${ink.k2}</string></dict>
    </dict>
    <dict>
      <key>scope</key><string>comment, punctuation.definition.comment</string>
      <key>settings</key><dict><key>foreground</key><string>${ink.k3}</string><key>fontStyle</key><string>italic</string></dict>
    </dict>
  </array>
</dict>
</plist>
`;
}

export const OUTPUTS: Record<string, () => string> = {
  "tokens/tokens.css": css,
  "typst/packages/local/mdpdf/0.1.0/code.tmTheme": tmTheme,
};

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const [file, make] of Object.entries(OUTPUTS)) {
    writeFileSync(path(file), make());
    console.log(`wrote ${file}`);
  }
}
