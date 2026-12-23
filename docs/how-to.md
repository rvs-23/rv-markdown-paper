# How-to guides

Each recipe is independent. Commands run from the repo root; `mdpdf` is `node bin/mdpdf.js` if you have not run `npm link`. Every flag can also go in the note's front matter. A flag on the command line wins. See [Reference](reference.md) for all values.

## Choose paper, accent and font

```sh
mdpdf note.md --paper-bg glacier --font atkinson
mdpdf note.md --paper-bg platinum --accent vermilion
```

Papers: `parchment`, `glacier`, `platinum`. The accent follows the paper (vermilion, prussian, graphite) unless you set `--accent`. Fonts: `google` or `atkinson`.

In front matter:

```yaml
paper-bg: glacier
accent: prussian
font: atkinson
```

## Print on A5

```sh
mdpdf note.md --page-size A5
```

Type scales to 0.9 and spacing to 0.8. The cue column shrinks to 28.2 mm.

## Put the cue column on the right

Lessons only:

```sh
mdpdf lesson.md --cue-side right
```

## Number sections

```sh
mdpdf note.md --section-numbers
```

Every `##` gets a serif numeral. To turn it off when front matter turns it on, use `--no-section-numbers`. A heading that already starts with `3. ` keeps its own number.

## Set the header and footer

Front matter:

```yaml
locator: Lesson 05          # header, top left
series: Developer Foundations   # footer, bottom left
author: Rv                  # footer, tracked capitals
```

Without `locator`, the header shows the note's parent folder name. Without `series`, the footer shows the vault name (the nearest parent folder with `.obsidian`, else the note's folder). `author` has a flag too: `--author "Rv"`. A list (`author: [Rv, Ben]`) prints joined with commas. A date that does not exist, such as `2026-02-31`, prints as written.

## Write Hindi or Kannada notes

```yaml
lang: hi    # or kn
```

or `mdpdf note.md --lang kn`. Devanagari and Kannada glyphs always draw, through the bundled Noto fallback fonts. `lang` adds what the script needs: 20 percent more line spacing, emphasis as a heavier weight instead of italic, and callout labels in the script. For a note that mixes both scripts, set `lang` to the main one. See `design/claude-design/essay-scripts.md`.

## Get diagrams drawn

Mermaid blocks need mermaid-cli and Chrome. Without them, `mdpdf` prints the diagram source as a code block.

1. Install mermaid-cli and Puppeteer, which it uses to run Chrome: `npm install -g @mermaid-js/mermaid-cli@12 puppeteer@25`. mermaid-cli 12 needs Node 22.13 or later. Versions 11 and 12 are supported and draw the same diagrams; any other major version prints a warning.
2. Install a Chrome: `puppeteer browsers install chrome-headless-shell`, the small build the tests use. If you have Google Chrome, you can skip this: on macOS its default install path is found for you.
3. If `mmdc` is not on your PATH, point to it: `export MDPDF_MMDC=/path/to/mmdc`.
4. If Chrome lives elsewhere: `export PUPPETEER_EXECUTABLE_PATH=/path/to/chrome`.

Check it works:

```sh
mdpdf tests/fixtures/mermaid-all.md -o /tmp/mermaid.pdf
```

Skip drawing, for speed or for a text-only copy:

```sh
mdpdf note.md --no-mermaid
```

A diagram that fails prints a warning and falls back to code. If mermaid-cli isn't found (or `MDPDF_MMDC` points nowhere), diagrams print as code with one warning.

## Embed a note or an image from the vault

```md
![[Spark shuffle basics]]
![[Spark shuffle basics#Partitions]]
![[chart.png|300]]
```

`mdpdf` looks for the file next to your note, then from the vault root, then by file name anywhere in the vault. A note embed prints inside a ruled block with its name above it. `#Heading` embeds only that section. Outside a vault, the search by name covers only two folder levels below the note (an `images/` folder beside it works). Symlinked folders are not followed, and a symlink leading out of the vault counts as not found. A file that is not a PNG, JPEG, GIF, WebP or SVG, or one that is damaged, is skipped with a warning. Embeds inside an embedded note do not expand. `|300` sets an image width in pixels.

Ordinary `![caption](path.png)` works the same way. Remote URLs do not: they print a warning.

## Print a wide table on a landscape page

A table that can't be read in portrait moves to a landscape page by itself, with its heading. If it doesn't fit there either, it prints as one card per row. To choose landscape yourself:

```md
## Leaderboard {.landscape}

| Rank | Project | … 15 columns … |
```

The section starts on a landscape page and the next section returns to portrait. For content that isn't a whole section, wrap it in `:::landscape` … `:::`. For a document that is landscape throughout, use `--orientation landscape` or `orientation: landscape` in front matter.

## Add contents, a cover or a watermark

```yaml
toc: true          # contents after the title
cover: true        # title page; numbering starts on the next page
watermark: Draft   # light diagonal text on every page
```

The same work as flags: `mdpdf note.md --toc --cover --watermark Draft`.

## Put a logo in the header

```sh
mdpdf note.md --logo ~/Downloads/brand.png
```

The logo prints top right on every page. PNG, JPEG, GIF, WebP and SVG work. A white logo made for a dark website disappears on light paper; use a dark version. In front matter, `logo: brand.png` finds the file next to the note or in the vault.

## Start a section on a new page

```md
## Checklist {.pagebreak}
```

Or put `\newpage` on a line of its own wherever the page should break.

## Link to a heading in the same note

```md
## Contents

- [[#Setup]]
- [Results](#results)
```

Both jump to the heading in the PDF, with no footnote. `[[#Setup]]` prints as plain text and `[Results](#results)` underlined. For a contents list with page numbers, use `toc: true` instead.

## Refer to a figure or equation by number

```md
The skew is plain in [@fig:skew]; [@eq:ratio] measures it.

![Rows per partition](skew.png){#fig:skew}

$$S = \frac{\max n_i}{\bar n}$$ {#eq:ratio}
```

This prints "Fig. 1" and "(1)", whichever comes first in the note.

## Export PNG or SVG pages

```sh
mdpdf note.md -o pages.png    # pages-1.png, pages-2.png, ...
mdpdf note.md -o pages.svg
```

PNG renders at 144 ppi. If an earlier export to the same name had more pages, the extra files stay, and a warning names them.

## See the generated Typst

```sh
mdpdf note.md --typst             # writes note.typ
mdpdf note.md --typst -o out.typ
```

Use it to debug layout. The Typst imports the `mdpdf` package from `typst/packages`.

## Compare against the design

```sh
npm run compare
```

This renders each test note from `design/claude-design/` and writes `compare/index.html`, which shows each design page beside ours. Design screenshots are cached in `compare/design/`. To shoot them again, run `npm run compare -- --design`. That needs the `agent-browser` CLI.

## Update design tokens

Edit `tokens/tokens.json`, then:

```sh
npm run tokens
```

This rewrites `tokens/tokens.css` and the syntax theme `code.tmTheme`. Commit both with your change. The tests fail when they are stale.

## Run the tests

```sh
npm test               # everything except drawing diagrams; never starts Chrome
npm run test:browser   # the diagram tests: mermaid-cli and Chrome
npm run test:all       # both
```

All need Node 22.12 or later and Typst on PATH. `npm test` gives the same result on any machine with Typst and Poppler; without Poppler, some layout tests skip themselves. The diagram tests skip themselves without `mmdc`, and depend on the mermaid-cli and Chrome versions installed. They are written against mermaid-cli 12.2.0 with Puppeteer's chrome-headless-shell. Type-check only: `npm run typecheck`.

GitHub runs these on each pull request and on `main` (`.github/workflows/test.yml`):

| Check | Runs |
|---|---|
| `Typst 0.14.2`, `Typst 0.15.1` | The type check and `npm test`, on the oldest supported Typst and the current one. |
| `Diagrams` | `npm run test:browser`, with fixed versions of mermaid-cli, Puppeteer and Chrome. |

A pull request can't merge until all three pass. That rule is a GitHub ruleset on `main`, and it knows the checks by name. When you change a Typst version in the workflow, change the name in the ruleset too, or merging stays blocked.

## Update the maths package

mitex is a copy in `typst/packages/preview/mitex/<version>`, so Typst never downloads it. To update it, put the new version's folder there in place of the old one, then change the version in `lib.typ`, `src/render.ts` and `src/generate/latex.ts`. Run `npm test` on every Typst version the workflow lists: a new mitex can use symbol names that an older Typst doesn't have.
