# Reference

## Command line

```
mdpdf <note.md> [-o out.pdf|out.png|out.svg] [options]
```

One input file, ending in `.md` or `.markdown`. Zero, several or another type is a usage error.

There are two page styles. `default` sets a plain Obsidian note in one column. `lesson` is Cornell style: headings and `:::margin` notes go in a cue column beside the body (see [Lesson structure](#lesson-structure)).

| Flag | Values | Default | Front matter key |
|---|---|---|---|
| `--type` | `default` (alias `note`), `lesson` (alias `cornell`) | `default` | `type` |
| `--paper-bg` | `parchment`, `glacier`, `platinum` | `parchment` | `paper-bg` |
| `--accent` | `auto`, `vermilion`, `prussian`, `graphite` | `auto` | `accent` |
| `--font` | `google`, `atkinson` | `google` | `font` |
| `--page-size` | `A4`, `A5` (any case) | `A4` | `page-size` |
| `--cue-side` | `left`, `right` (lessons only) | `left` | `cue-side` |
| `--section-numbers` | switch | off | `section-numbers` |
| `--no-section-numbers`, `--no-toc`, `--no-cover` | switch, CLI only | none | none |
| `--author` | text | none | `author` |
| `--lang` | `en`, `hi`, `kn` | `en` | `lang` |
| `--orientation` | `portrait`, `landscape` | `portrait` | `orientation` |
| `--toc` | switch | off | `toc` |
| `--cover` | switch | off | `cover` |
| `--watermark` | text | none | `watermark` |
| `--logo` | image path | none | `logo` |
| `-o`, `--output` | path ending `.pdf`, `.png` or `.svg` | input name + `.pdf`, beside the input | none |
| `--typst` | switch | off | none |
| `--no-mermaid` | switch | off | none |
| `-h`, `--help` | switch | | none |
| `-v`, `--version` | switch | | none |

Notes:

- `--accent auto` pairs with the paper: parchment with vermilion, glacier with prussian, platinum with graphite.
- `--section-numbers`, `--toc` and `--cover` take no value. Each has a `--no-` form that forces it off, even when front matter turns it on.
- `--typst` writes the generated Typst source to `<input name>.typ`, or to `-o`, which must then end in `.typ`.
- Enum values are case-insensitive, except that `page-size` is upper-cased.
- Boolean front matter accepts `true`, `false`, `on`, `off`, `yes`, `no`, `1`, `0`. An empty value (`section-numbers:` with nothing after it) counts as on.

## Precedence

For each option: an explicit CLI flag, then front matter, then the default.

A front matter `type` other than `default`, `lesson` or their aliases is ignored and the default applies, because Obsidian notes use `type` for their own purposes. A list where text is expected (Obsidian's multi-value properties) is joined with commas; any other list or map there is ignored with a warning. Every other bad front matter value is an error. So is a bad CLI value.

## Front matter

YAML between `---` lines on the first lines of the file. An empty block is valid. Invalid YAML stops the run, except in an embedded note, where it warns.

| Key | Effect |
|---|---|
| `type`, `paper-bg`, `accent`, `font`, `page-size`, `cue-side`, `section-numbers`, `author`, `lang`, `orientation`, `toc`, `cover`, `watermark`, `logo` | Same as the flag of the same name. |
| `title` | The title, when the note has no leading `#` heading. |
| `subtitle` | Serif line under the title. |
| `date` | Printed under the title. A date such as `2026-11-02`, alone, prints as `2 November 2026`. Anything else, including a date with more after it, prints as written. |
| `locator` | Header text, top left. Default: the note's parent folder name. |
| `series` | Footer text, bottom left. Default: the vault name. Outside a vault it is left out unless `locator` is set, so the folder name doesn't print twice. |

The vault is the nearest parent folder that holds `.obsidian`. With none, it is the note's own folder.

## Title and headings

- A leading `#` heading is the title; without one, front matter `title` is. Later `#` headings act as `##`.
- `##` is a section. `###` is a sub-section. `####` is a small caps label. `#####` is a medium-weight line. `######` is an italic grey line. Deeper levels fold into level 6.
- `## 3. Name` and `### 3. Name`: the `3.` becomes a serif numeral.
- In the default type, content under a numbered `###` hangs at the numeral column.
- `--section-numbers` numbers each `##` that has no number of its own.

## Output formats

| Extension | Result |
|---|---|
| `.pdf` | One file. |
| `.png` | One file per page, `out.png` becomes `out-1.png`, `out-2.png`. 144 ppi. |
| `.svg` | One file per page, same naming. |

An export with fewer pages than the last one leaves the extra files in place and warns, naming them.

Output is deterministic: same input, same bytes, given the same Typst version (and mermaid-cli and Chrome versions for diagrams). See [Explanation](explanation.md).

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Success, or help or version printed. |
| 1 | Other failure: invalid front matter YAML, unexpected error. |
| 2 | Usage error: unknown flag, bad value, wrong number of inputs, missing input file, input that is a directory or not Markdown, bad output extension, output that cannot be written. |
| 3 | Typst failed, or Typst was not found. |

Warnings go to stderr, prefixed `mdpdf: warning:` or `typst:`. They do not change the exit code.

## Environment variables

| Variable | Effect |
|---|---|
| `MDPDF_TYPST` | Typst binary. Default `typst` on PATH. |
| `MDPDF_MMDC` | Path to `mmdc`. Default: first `mmdc` on PATH. If it isn't found, diagrams print as code with a warning. |
| `PUPPETEER_EXECUTABLE_PATH` | Chrome for diagrams. Default: Puppeteer's chrome-headless-shell if installed, else Google Chrome in `/Applications` on macOS, else whatever Puppeteer finds. |
| `SOURCE_DATE_EPOCH` | PDF creation timestamp. Default `0`. |

## Markdown

### Text

| Syntax | Renders as |
|---|---|
| Paragraphs | Ragged right, no hyphenation. A number stays on the line with its unit (`10 GB`, `5 ms`, `40 mm`, `₹4.9 Cr`, `₹52 L`). |
| `**bold**` | Weight 600. |
| `*italic*` | Italic. For `hi` and `kn`, weight 500. |
| `~~strike~~` | Struck, grey. Two tildes only. |
| `` `code` `` | Mono, on a tone darker than the surface. No background in captions, cues, answers and the summary. |
| `<br>` | Line break. |
| `<sup>`, `<sub>` | Superscript, subscript. |
| `<u>` | Underlined, like a link's underline. |
| `<kbd>` | Mono, in a hairline box. |
| Other HTML | Inline: the tag is dropped and its text kept, with a warning naming the tag. A block of HTML on lines of its own (`<details>`, `<center>…</center>`) is dropped with its text, with a warning. Closing tags and `<!-- comments -->` drop without one. |
| `---` | Short centred rule. |
| `> quote` | Left rule, softer ink. |

### Lists and tasks

- `-` bullets print as an en dash. Ordered lists print serif numerals; the start number is kept. Nested ordered lists use letters.
- `- [ ]` and `- [x]` print checkboxes; done items turn grey. A plain item in a task list keeps its dash.

### Tables

GFM tables with column alignment. Column widths follow content length. A body cell, outside the first column, that holds only digits, spaces and `: · . , % × x + - − – ₹ $ € £ ( ) / ~ ≈`, plus the units L, K, M, B, Cr, Mn, Bn, lakh and crore, sets in mono. Tables with more than five columns use a smaller size. Header cells set as small caps labels, and a long label wraps at its spaces rather than widening its column.

### Code

Fenced blocks. The info string takes these forms:

````
```py
```py title="app.py"
```{.py filename="app.py" lang-label="Python"}
````

- `title` or `filename` prints in the strip above the code.
- The language label is the language upper-cased, with these names: `py` and `python` as PYTHON, `pyspark`, `js` as JAVASCRIPT, `ts` as TYPESCRIPT, `sh` as SHELL, `bash`, `zsh`, `conf`, `yml` as YAML, `md` as MARKDOWN, `rs` as RUST, `rb` as RUBY. `lang-label` overrides it.
- Highlighting uses three tones: strings, comments in italic, everything else.
- Tabs become four spaces. Lines wrap to the panel width, at a space where one is near the end, else after `,` `(` `[` `{` or before `.`. A wrapped line hangs two columns past its indent and shows `↪`.
- Fences inside callouts and quotes work.

### Figures

A paragraph that holds only an image, `![caption](path)` or `![[path]]`, becomes a numbered figure: `Fig. 1`, `Fig. 2`. Mermaid diagrams share the numbering.

- The alt text is the caption. Inline Markdown in it renders: code, emphasis, links, maths.
- `![caption|360](x.png)` and `![[x.png|360]]` set the width to 360 px, at 96 px per inch, capped at the column width. `|360x200` reads only the width.
- Without a width, a raster image uses its own pixel width at 96 px per inch (the same rate as `|n`), capped at the column. Small images are not enlarged.
- A figure never exceeds the page height. It scales down to fit.
- Formats: PNG, JPEG, GIF, SVG, WebP.
- An image in a line of text sets 1 em tall, with no caption.
- Not found: `↳ target` in grey, plus a warning. Remote URL, or a damaged or truncated image file (PNG, GIF and WebP are checked block by block and JPEG up to its image data; an SVG must be well-formed XML with an `svg` root in the SVG namespace): same. So is an image that passes those checks but that Typst still can't decode, such as an SVG with an unquoted attribute or no size: each image is drawn once before the note builds.

### Maths

`$x^2$` inline and `$$x^2$$` display, in LaTeX through the vendored mitex package. Display maths is centred and numbered `(1)`, `(2)`. `$$` on one line, alone in its paragraph, is display maths. A single `$$` in the middle of a line prints as text.

A `$` is not maths when whitespace follows the opening one, whitespace precedes the closing one, or a digit follows the closing one. `$5 and $10` prints as text.

A `%` starts a LaTeX comment to the end of its line; `\%` prints a percent sign. A formula that mitex fails on (an unknown command or environment, unbalanced braces) prints as code with a warning, and the others still print as maths; comments are not checked. On Typst 0.14, `\trianglelefteq`, `\unlhd` and the other triangle relations print as code too: mitex uses their Typst 0.15 names.

### Mermaid

A fence with the language `mermaid` is drawn with mermaid-cli, in the document's colours and fonts, and set as a numbered figure.

- A `title:` in the diagram's own `---` header becomes the caption.
- Without mermaid-cli, with `--no-mermaid`, or when a diagram fails or uses HTML labels, the source prints as a code block labelled MERMAID.
- Styled types: flowchart, sequence, class, gantt, pie, timeline, mindmap, gitGraph. Other types go through mermaid-cli with the same base theme, but their look is not tuned.
- `:::accent` on a flowchart node colours it with the accent.

### Callouts

```md
> [!tip] Optional title
> Body text.
```

The text after the marker on the first line is the title. The label is the type, upper-cased, as written. For `hi` and `kn`, these types have script labels: note, tip, warning, danger, summary, answer, question, example, info.

| Look | Types | Appearance |
|---|---|---|
| neutral | note, info, abstract, summary, tldr, todo, example, quote, cite | Paper tone p7, grey rule. |
| accent | tip, hint, important, success, check, done, question, help, faq | Accent rule and label. |
| warning | warning, caution, attention, failure, fail, missing, bug | Darker tone p11, black rule. |
| inverted | danger, error | Black fill, paper-coloured text. |

- Unknown types take the neutral look and print their own name as the label.
- `[!type]-` folds the callout to one line: the label and the title (or the label alone). The body is not printed. `[!type]+` prints open.
- Callouts nest two levels. A deeper one prints at the second level's depth.
- Inside a callout, code and inline code step one tone off the callout's fill.

### Directives

```md
:::name[Optional title]
Body.
:::
```

A space after `:::` is accepted. Directive names:

- Any callout type, such as `:::tip` or `:::warning`, makes that callout. The bracket text is the title.
- `:::margin` is a cue in a lesson, and a quiet aside in the default type. `:::margin[Term]` leads the note with **Term**, as writing `**Term**` first would.
- `:::summary` is the summary band in a lesson.
- `:::signature` is a sign-off. Its last line is the name, set in the serif italic like a signature; any lines before it (`Warm regards,`) print as body text above it. Formatting on the name is dropped. It stays whole on one page.
- `:::landscape` and `:::portrait` print their body on pages of that orientation; see [Page orientation](#page-orientation).
- Any other name prints its body with no wrapper.

Inline and one-line forms such as `5:45` stay plain text.

### Obsidian syntax

| Syntax | Result |
|---|---|
| `[[Note]]`, `[[Note\|alias]]` | The alias, or the target, as plain text. `Note#Heading` shows as `Note › Heading`. No link. |
| `[[#Heading]]`, `[[#Heading\|alias]]` | The same plain text, linked to that heading in this note. |
| `![[image.png]]`, `![[image.png\|300]]` | Image. A paragraph holding only an embed is a figure. |
| `![[Note]]`, `![[Note#Heading]]` | Note embed, see below. |
| `![[file.pdf]]`, audio, video and any other file that is not a note or a supported image | The file name in grey. Types mdpdf does not know, such as `.canvas` and `.heic`, also give a warning. |
| `#tag` | Mono, accent colour. Needs a start of text, space or `(` before it, and at least one letter. |
| `==text==` | Highlight, tone p11. The markers cannot touch space inside. May wrap bold or italic. |
| `%%comment%%` | Removed, on one line or across lines. Not inside code. A `%%` that is never closed prints as text, with a warning. |
| `^block-id` at the end of a line | Removed. |
| `{#id .class}` after a heading, image or display maths | Removed (Pandoc attributes from older notes). |

Files resolve relative to the note, then from the vault root, then by file name anywhere in the vault (shortest path wins). `.obsidian`, `.trash`, `.git` and `node_modules` are skipped. Nothing outside the vault root is read: a symlink whose target lies outside it counts as not found.

A note embed prints in a block with a left rule and the note's name (and heading) above it. Its front matter is dropped. Its headings move one level deeper. Embeds inside it do not expand. `#Heading` takes the section up to the next heading of the same or higher level, with the note's footnote definitions. Its headings never take a section number. Block-id embeds (`#^id`) are not supported.

### Footnotes and links

- `[^1]` with `[^1]: text` prints a page footnote, numbered by position. It can hold several paragraphs, lists, code and tables. One cited in a table header prints once, even when the header repeats on later pages or the table sets as cards. A second reference to the same note points back to the first. Two markers side by side get a comma between them, so notes 1 and 2 never read as 12. An undefined reference prints as written.
- `[text](url)` prints underlined text and the URL as a footnote, without `https://` or a trailing `/`. `[text]()` prints the text alone.
- `[text](#heading)` prints underlined text that jumps to that heading, with no footnote. The name can be GitHub's (`#my-heading`; a repeated heading adds `-1`, `-2`) or Obsidian's (`#My%20Heading`). A name that no heading has prints the text and warns. Inside an embedded note, links reach only that note's headings.
- Reference links and images, `[text][ref]`, `[ref][]`, `[ref]` and `![alt][ref]`, use the note's `[ref]: url` definitions and print as their inline forms.
- A bare URL, or a link whose text is its URL (or its address, for `mailto:`), prints in mono, with no footnote, and can be clicked. Other `mailto:` links get the address as their footnote.

### Cross-references

- `{#fig:name}` after an image (`![Cap](x.png){#fig:name}`, `![[x.png]]{#fig:name}` or the reference form `![Cap][ref]{#fig:name}`) or `{#eq:name}` after display maths (`$$…$$ {#eq:name}`) names it. Ids work inside callouts, quotes and lists too.
- `[@fig:name]` prints `Fig. 1`; `[@eq:name]` prints `(1)`. The reference may come before or after its target.
- A reference to a name that doesn't exist prints as written, `[@fig:name]`, with a warning. A name used twice keeps the first, with a warning.

### Page breaks

- `\newpage` alone on a line, or `<div style="page-break-after: always"></div>`, starts a new page.
- `{.pagebreak}` after a `##` to `######` heading (`## Checklist {.pagebreak}`) starts that section on a new page. On the title it is ignored.
- Inside a callout, list, quote, embed, margin note, summary band or a numbered step's body, a page break is ignored.

### Symbols

Symbols such as ❗ ✓ ✗ ⚠ ★ ☐ ☑ and emoji such as 🚩 ✅ ❌ print in the text's own ink colour. Each fallback list ends with Typst's built-in DejaVu Sans Mono and New Computer Modern Math, then the bundled Noto Sans Symbols 2 and Noto Emoji, so a symbol prints from the first of these that has it (✓ ✗ ⚠ come from DejaVu). Colour emoji are not supported. A character that prints but that no bundled font has gets a warning, wherever it comes from: the text, the front matter or an embedded note.

## Page orientation

- `--orientation landscape` sets every page landscape. Margins stay the same and the text column takes the extra width; a lesson keeps its cue column, and the body column widens.
- `{.landscape}` (or `{.portrait}`) after a top-level `##` to `######` heading prints that section, up to the next heading of the same or higher level, on pages of that orientation. A `---` just before the section is dropped, since the section starts a page.
- A `:::landscape … :::` (or `:::portrait`) container does the same for any content.
- That content starts a new page. The page after it returns to the document's orientation. A run longer than a page continues on pages of the same orientation.
- The header, footer and folio follow each page's orientation, and page numbers run on in sequence.
- Tables, code and diagrams fit the width of the page they sit on, and figures and kept-whole blocks fit its height. A wide table that doesn't fit in portrait gets a landscape page automatically (see [Pagination](#pagination)). Inside a callout, list or other container, `:::landscape` prints its content in place.

## Contents, cover, watermark and logo

- `--toc` prints a contents list after the title: each `##`, and indented beneath it each `###`, with its page number. Headings inside callouts, lists and embeds are left out. In a lesson the contents sit before the first row.
- `--cover` prints the title, subtitle, date and author alone on a first page, with no header or footer. Numbering starts at 1 on the page after it. Without a title it is ignored, with a warning.
- `--watermark Draft` prints large, light text diagonally across every page, the cover included, under the text.
- `--logo brand.png` prints the image top right, centred on the header line, 7 mm tall. A `--logo` path is read from anywhere, relative to the working folder. A front matter `logo:` resolves like an embed: next to the note, then from the vault root, then by name. A missing file, or one Typst can't draw, warns and prints no logo.

## Lesson structure

Set `type: lesson` (or `type: cornell`). The page is a grid: a cue column (40 mm on A4, 28.2 mm on A5) and a body, 6 mm apart on A4 and 4.5 mm on A5. `--cue-side` picks the side.

One grid row is made for:

- each `##`, with a hairline above it;
- each `###`, with no hairline;
- each knowledge-check question;
- the content before the first heading, in a row with no heading.

The rest is body text of the row above it, `####` included. A `##` with no text of its own, followed straight by a `###`, shares that row: both headings stack in its cue. A `##` or `###` inside a callout, list or embed sets as a body heading.

| Source | Where it goes |
|---|---|
| `##` or `###` | Cue column, level with the first body line. |
| `## 2. Name` or `--section-numbers` | A serif numeral above the `##` heading. For `###`, beside it. |
| `:::margin` | Cue column, under the heading of the nearest earlier `##` or `###`. Several stack. In a left column, text sets flush right; a list keeps its markers beside its text and sits against the right edge as one block. A word wider than the column, in a cue, its heading or an answer, breaks after `_`, `.`, `/`, `:` or `-`, or anywhere if it has none. |
| An ordered list of one item, then a folded callout | A question row. The question is in the body, with its list number. The answer is in the cue column, labelled by the callout title, else ANSWER. |
| `> [!summary]` or `:::summary` at the top level | A full-width band, with a SUMMARY label in the cue column. |

A cue belongs to a row, so it cannot overlap text of another row. If the cue is taller than the body, the row grows. A row starts on a new page when its whole cue would not fit, so a cue never runs on away from its text.

Running head: from page 2, the text of the latest earlier `##`, without its footnotes, prints in the cue column at the top of the page, unless a row begins within 12 mm of the top or the previous row's cue continues onto the page.

In the default type there is no grid: `:::margin` is an aside and a summary is a callout.

## Pagination

- Headings keep with the next block. So does a paragraph that is only bold text (`**hogu**`), or a line of up to 300 characters ending in a colon. If under 64 pt remain (51 pt on A5), the heading moves to the next page. Inside callouts, embeds and lists, a heading does not move.
- A lesson row needs room for its whole cue; a question row stays whole.
- A `---` just before a heading moves with it and is dropped when the heading starts a page. Any other `---` that lands at a page top is not drawn. In a lesson, a `---` closing a section is dropped: the next section's hairline marks the break.
- Callouts, figures, summary bands and code blocks under 12 lines move whole to the next page rather than split. A block taller than a page splits where it starts, since moving it would only leave a gap.
- Code of 12 lines or more splits across pages. Each new page repeats the strip, with `continued` (or `· continued` after a title).
- A figure taller than a page scales down.
- Footnotes sit at the foot of the page that cites them.
- A table's longest words may take at most 80% of the width; past that its text shrinks, down to 6.5 pt, so the wordiest columns get the rest.
- A table that can't be read in portrait (its words don't fit even at 6.5 pt, or a row would be taller than 90% of a page) moves to a landscape page of its own if it fits there, taking the heading and intro line just before it. The page after it returns to portrait. Inside callouts, lists and lessons no page can start, so this step is skipped.
- A table that doesn't fit in landscape either prints as one card per row: the row's name in bold, then each header beside its cell. A single row taller than a page prints as a card on its own, and the table resumes after it with its header.
- A paragraph of up to 300 characters straight before a table introduces it and stays on the table's page.
- A table with fewer than 9 body rows moves whole to the next page. A longer one starts only where its header and first 3 rows fit, then breaks between rows, and the header repeats.

## Design tokens

`tokens/tokens.json` is the single source for colours, type, spacing, page sizes, fonts, callout looks and Mermaid sizes. Units: points for type, millimetres for lengths.

| Output | Made by |
|---|---|
| The Typst theme | `src/theme.ts`, on every run. |
| Mermaid colours and sizes | `src/convert.ts`, on every run. |
| `tokens/tokens.css` | `npm run tokens`. |
| `typst/packages/local/mdpdf/0.1.0/code.tmTheme` | `npm run tokens`. |

The template, `typst/packages/local/mdpdf/0.1.0/lib.typ`, hard-codes no colour. A test enforces that and checks the generated files are current.

Fonts are bundled in `fonts/`, as static TTFs built by `scripts/build-fonts.py`. Typst runs with system fonts off.
