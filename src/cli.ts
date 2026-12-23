#!/usr/bin/env node
/** mdpdf <note.md> [-o out.pdf|.png|.svg] [flags] */
import { accessSync, constants, existsSync, statSync, writeFileSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FLAGS, OptionError, type CliLayer, type Flag } from "./options.js";
import { prepare } from "./convert.js";
import { badFormulas, compile, formatOf, OutputError, TypstError } from "./render.js";
import { mermaidRenderer } from "./prepare/mmdc.js";
import { isNoteFile } from "./prepare/vault.js";

const HELP = `mdpdf: one Markdown file in, one PDF out.

Usage: mdpdf <note.md> [-o out.pdf|out.png|out.svg] [options]

Options (each can also be set in front matter; a flag given here wins):
  --type default|lesson             default: a plain Obsidian note; lesson (or cornell):
                                    headings and :::margin notes in a cue column
  --paper-bg parchment|glacier|platinum   (default: parchment)
  --accent auto|vermilion|prussian|graphite (default: auto, paired with the paper)
  --font google|atkinson            (default: google)
  --page-size A4|A5                 (default: A4)
  --cue-side left|right             lesson only (default: left)
  --section-numbers                 serif accent numeral before each ##
  --no-section-numbers, --no-toc, --no-cover
                                    turn a switch off when front matter turns it on
  --author <name>                   footer, in tracked capitals
  --lang en|hi|kn                   script settings (default: en)
  --orientation portrait|landscape  page orientation (default: portrait)
  --toc                             contents list of the ## and ### headings
  --cover                           a cover page from the title, subtitle, date and author
  --watermark <text>                large light text across every page, e.g. Draft
  --logo <image>                    logo in the header, top right (PNG, JPEG, GIF, WebP or SVG)

  -o, --output <file>   output path (default: beside the note); .png/.svg write one file per page
  --typst               write the generated Typst source instead of compiling
  --no-mermaid          print Mermaid blocks as code instead of drawing them
  -h, --help            show this help
  -v, --version         show the version`;

async function main(argv: string[]): Promise<number> {
  const options: Record<string, { type: "string" | "boolean"; short?: string }> = {
    output: { type: "string", short: "o" },
    typst: { type: "boolean" },
    "no-mermaid": { type: "boolean" },
    help: { type: "boolean", short: "h" },
    version: { type: "boolean", short: "v" },
  };
  for (const [flag, spec] of Object.entries(FLAGS)) options[flag] = { type: spec.kind === "bool" ? "boolean" : "string" };
  // Every switch has a --no- form that wins over front matter.
  const switches = Object.entries(FLAGS).filter(([, spec]) => spec.kind === "bool").map(([flag]) => flag as Flag);
  for (const flag of switches) options[`no-${flag}`] = { type: "boolean" };

  const { values, positionals } = parseArgs({ args: argv, options, allowPositionals: true, strict: true });
  if (values.help) {
    console.log(HELP);
    return 0;
  }
  if (values.version) {
    const pkg = JSON.parse(readFileSync(fileURLToPath(new URL("../package.json", import.meta.url)), "utf8"));
    console.log(pkg.version);
    return 0;
  }
  if (positionals.length !== 1) {
    console.error(positionals.length ? "mdpdf takes one input file" : HELP);
    return 2;
  }
  const input = positionals[0]!;
  if (!existsSync(input)) throw new OutputError(`no such file: ${input}`);
  if (statSync(input).isDirectory()) throw new OutputError(`expected a Markdown file, got a folder: ${input}`);
  // Output never ends in these, so a run can't overwrite its own input.
  if (!isNoteFile(input)) throw new OutputError(`expected a Markdown file (.md or .markdown), got ${basename(input)}`);
  const layer: CliLayer = {};
  for (const flag of Object.keys(FLAGS) as Flag[]) if (values[flag] !== undefined) layer[flag] = values[flag];
  for (const flag of switches) if (values[`no-${flag}`]) layer[flag] = false;

  const ext = values.typst ? ".typ" : ".pdf";
  const output = resolve(String(values.output ?? join(dirname(input), basename(input, extname(input)) + ext)));
  if (!values.typst) formatOf(output);
  else if (extname(output).toLowerCase() !== ".typ") throw new OutputError(`--typst writes Typst source: the output must end in .typ, got ${basename(output)}`);
  try {
    accessSync(dirname(output), constants.W_OK);
  } catch {
    throw new OutputError(`can't write to ${dirname(output)}`);
  }
  if (existsSync(output)) {
    if (statSync(output).isDirectory()) throw new OutputError(`output is a folder: ${output}`);
    try {
      accessSync(output, constants.W_OK);
    } catch {
      throw new OutputError(`can't overwrite ${output}`);
    }
  }
  const result = await prepare(input, layer, values["no-mermaid"] ? null : mermaidRenderer(), !values["no-mermaid"]);
  for (const w of result.warnings) console.error(`mdpdf: warning: ${w}`);
  if (values.typst) {
    writeFileSync(output, result.typst);
    return 0;
  }
  let warnings: string[];
  let stale: string[];
  try {
    ({ warnings, stale } = await compile(result.typst, result.root, output));
  } catch (e) {
    if (!(e instanceof TypstError)) throw e;
    if (/@preview\/mitex/.test(e.message)) {
      // LaTeX the pre-check missed shouldn't cost the whole document: find the
      // formulas that fail, and build again with only those printed as code. If each
      // one works alone, they all print as code.
      let bad = await badFormulas(result.formulas, result.root);
      if (!bad.size) bad = new Map(result.formulas.map((f) => [f, "it failed to convert"]));
      const plain = await prepare(input, layer, values["no-mermaid"] ? null : mermaidRenderer(), false, bad);
      for (const w of plain.warnings) if (!result.warnings.includes(w)) console.error(`mdpdf: warning: ${w}`);
      ({ warnings, stale } = await compile(plain.typst, plain.root, output));
    } else {
      // A Typst crash inside a drawn diagram shouldn't cost the whole document:
      // build again with diagrams printed as code.
      if (!/panicked/.test(e.message) || values["no-mermaid"]) throw e;
      console.error("mdpdf: warning: Typst crashed drawing a diagram; diagrams print as code");
      const plain = await prepare(input, layer, null);
      ({ warnings, stale } = await compile(plain.typst, plain.root, output));
    }
  }
  for (const w of warnings) console.error(`typst: ${w}`);
  if (stale.length) {
    const names = stale.length === 1 ? basename(stale[0]!) : `${basename(stale[0]!)} to ${basename(stale.at(-1)!)}`;
    console.error(`mdpdf: warning: ${names} ${stale.length === 1 ? "is" : "are"} left from an earlier, longer export`);
  }
  console.error(`mdpdf: wrote ${output}`);
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e: unknown) => {
    const code = (e as { code?: string }).code ?? "";
    if (e instanceof OptionError || e instanceof TypstError || code.startsWith("ERR_PARSE_ARGS_") || e instanceof OutputError) {
      console.error(`mdpdf: ${(e as Error).message}`);
      process.exit(e instanceof TypstError ? 3 : 2);
    }
    console.error(`mdpdf: ${(e as Error).message ?? e}`);
    process.exit(1);
  },
);
