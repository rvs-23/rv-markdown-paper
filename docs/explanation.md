# Explanation

## Two styles

A note is either a plain Obsidian note (`default`) or a Cornell lesson (`lesson`). Both share one template and one design; only page structure differs. A default note runs in one column. A lesson splits each section into a row: the heading and its margin notes in a cue column, the text beside them. That split is why a lesson needs headings to do its layout, and why `:::margin` means "beside this section" in a lesson but is a quiet aside in a default note.

## The pipeline

A run has five stages. Each one hands a plain value to the next.

1. **Options.** Flags and front matter merge into one resolved set: flag, then front matter, then default. This runs first because every later stage depends on the paper, font and page size. An `auto` accent resolves to the paper's pair here.
2. **Parse.** Markdown becomes a syntax tree (remark, with GFM, maths and directives). Obsidian syntax is rewritten into four custom nodes: callout, highlight, tag and embed. Reference links and images become their inline forms. The generator then sees one vocabulary and does not need to know Obsidian exists.
3. **Prepare.** Everything that touches the outside world happens here: finding images and embedded notes in the vault, and drawing Mermaid diagrams in Chrome. Results attach to tree nodes. This is the only stage that reads other files or starts other programs, so the next stage can be pure.
4. **Generate.** The tree becomes Typst markup. This stage decides structure: figures and their numbers, lesson rows, heading numerals, code wrapping. It makes no decision about looks.
5. **Compile.** The Typst CLI turns that source into PDF, PNG or SVG. If it stops on a formula, `mdpdf` finds the ones that fail and builds again with those printed as code. The template (`lib.typ`) owns every look: sizes, colours, spacing. It reads them from a theme made from the tokens.

The split keeps each stage testable alone. `--typst` stops after stage 4, so you can read exactly what Typst received. When a page looks wrong, that file tells you whether the generator or the template is at fault.

## Why a lesson is a grid

The lesson layout puts cues beside the text they belong to. The easy way is a margin that floats notes beside the page. Floating notes collide when two cues want the same height, and then something has to push one of them away.

`mdpdf` avoids collisions by construction. Each `##`, `###` and knowledge-check question becomes one grid row. The row's cue cell holds the heading and that section's `:::margin` notes. The row's body holds the text. A row is as tall as its taller cell, so a long cue makes space instead of colliding. A cue can only ever sit beside its own section.

The cost is that a cue cannot reach into a neighbouring section. For a study page that is the intent.

## Why keep-with-next is layout-only

A heading must not end a page. The obvious fix is to ask where the heading landed and push it if it is near the bottom. In Typst, that query depends on the layout, and the push changes the layout, so the answer can flip on every pass and never settle.

The template reserves space instead. Before a heading, it places an invisible block, 64 pt tall (51 pt on A5), that cannot split. If the block does not fit, it moves to the next page, and the heading follows. Then the block steps back out of the flow. The decision uses only the room left on the page, never the result of a query, so it always converges. Callouts, figures, short tables and the summary band use the same trick with their own measured height. A block taller than a page skips it and splits where it starts, since it couldn't fit on the next page either. A label or a line ending in a colon uses Typst's own `sticky` blocks instead, which keep it on the page of whatever follows.

## Why tables measure their words

A table's columns follow a browser's automatic layout: each column gets at least its longest word, and the spare width goes to columns in proportion to how far each is from fitting its longest cell on one line. Guessing those widths from character counts went wrong in practice: a word like "Florenne" in one font is wider than its letter count suggests, and text spilled into the next column. So the generator passes each column's longest words and longest cell, and the template measures them in the fonts they print in.

When even the longest words can't sit side by side, the table's text shrinks until they do, down to 6.5 pt. Past that, smaller type is no longer the answer. The table moves to a landscape page, and if it doesn't fit there either, it prints as one card per row.

## How a landscape page gets its header

Typst draws the header, footer and logo from the page's background, which only knows the document's page size. A landscape section is printed with `page(flipped: true)`, so its background is set separately, to the same header and footer drawn for the wider page. That is why the page chrome (locator, series, author, logo, watermark) is handed to the template when it is built rather than to the document: both page shapes need it.

## Determinism

The same note and flags give the same bytes on the same setup. This matters when you compare renders, run regression tests, or commit PDFs. The setup is the Typst version and, for diagrams, the mermaid-cli and Chrome versions: a different Typst can lay out text differently, and a different Chrome can measure diagram text differently. Everything else is fixed by the project itself:

- **Fonts are bundled.** Typst runs with system fonts off. Static TTFs live in `fonts/`, so a different machine cannot substitute a different face.
- **Packages are vendored.** The maths package (mitex) is in `typst/packages`. Typst gets a private empty package cache and never goes online.
- **The timestamp is fixed.** PDF creation time is `0`, or `SOURCE_DATE_EPOCH` if you set it.
- **Mermaid is made repeatable.** When `mmdc` is installed as an npm package, diagrams draw with the bundled fonts loaded into Chrome before measuring, so text widths do not depend on the machine. The fallback path, which runs the `mmdc` binary, measures with system fonts and is less repeatable. Random ids, such as git commit hashes, are replaced with stable ones, and the SVG is cleaned the same way every time. A test checks two runs are byte-identical.

## Tokens are the single source

`tokens/tokens.json` holds every design value: colour, type size, spacing, page size, callout grouping, Mermaid sizes. Nothing else may hold a copy.

`src/theme.ts` turns the tokens into a Typst dictionary on each run. The template reads only that dictionary, and a test fails if the template contains a colour literal. The Mermaid look comes from the same tokens, scaled for A5. Two files serve other consumers, so they are generated: a CSS file for the future HTML output, and the code syntax theme. `npm run tokens` writes them, and a test fails when they fall behind.

The result is that one edit to the tokens changes the template, the diagrams and the generated files together, and cannot leave them disagreeing.

## How Obsidian syntax is handled

Obsidian notes carry syntax that Markdown does not define. `mdpdf` reads the common parts and rewrites them in the parse stage:

- Comments (`%%`), block ids (`^id`) and leftover Pandoc attributes (`{#id}`) are removed before parsing. Code fences, indented code and code spans are left alone, and so is `$$` maths, where `x ^2` is a superscript.
- Callouts are block quotes whose first line is `[!type]`. They become callout nodes. Folding (`-`) is kept, and a fold is what marks a lesson answer.
- Highlights and tags become inline nodes. A wikilink to another note keeps only its text, because a PDF has no vault to link into. `[[#Heading]]` points inside the note, so it becomes a link.
- Embeds are resolved in the prepare stage, using Obsidian's order: next to the note, then from the vault root, then by file name. One level of note embed is read. Embeds inside embeds do not expand, so a loop cannot happen.

The vault root is also the Typst root, so Typst can't read past it. The prepare stage, which reads embedded notes itself, follows symlinks before it accepts a path. Together they keep files outside the vault from being read.

## The design and the mock

`design/claude-design/` is the Claude Design set: HTML pages that show the intended output, plus a spec sheet and test notes. It is the target. The tooling that built those pages (`design/claude-design/tools/`) is a browser mock. It is not ported. `mdpdf` is a separate implementation on Typst that aims at the same pages.

`npm run compare` closes the loop. It renders the same notes with the same flags and sets each of our pages beside its design page. Differences you find there are bugs in `mdpdf` or gaps in the design, never differences in the mock.

## Known limits

- Mermaid: flowchart and sequence are the core types. The other six styled types (class, gantt, pie, timeline, mindmap, gitGraph) are approximate. Diagrams that need HTML labels print as code.
- Images are not recoloured. Without a `|width`, an image prints at its pixel width at 96 px per inch, capped at the column.
- Input is one file. There is no folder input yet.
- Output is PDF, PNG and SVG. There is no HTML output yet. The generated `tokens.css` is ready for it.
- Diagrams with Hindi or Kannada labels are drawn by Chrome and embedded as vector PDF, because Typst cannot shape these scripts inside SVG. They need the library form of mermaid-cli. In PNG and SVG page exports Typst draws a white box behind them; the PDF is correct.
- Scripts: English, Hindi and Kannada, with fallback fonts for symbols (❗ ✓ ✗ ⚠ ★) and emoji (🚩 ✅ ❌, in one ink colour). A character no bundled or Typst font covers (CJK, for example) gets a warning and may print as a box.
- Remote images are not fetched. Wikilinks to other notes print as plain text.
