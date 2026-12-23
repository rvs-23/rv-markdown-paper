# rv-md-paper

`mdpdf` turns a Markdown note into a print-quality PDF, with Typst and the rv-md-paper design. Version 1.0.

Two page styles:

- **default**: a regular Obsidian note, in one column.
- **lesson** (Cornell): headings and `:::margin` notes (terms, refs, cue questions) sit in a side column, left or right, beside the text.

Pick one with `type: lesson` in front matter, or `--type lesson`.

Also: landscape pages for wide tables, a contents list, a cover page, a watermark, a header logo, page breaks, cross-references to figures and equations, and symbols and emoji (in one ink colour). See the [how-to guides](docs/how-to.md).

## Install

You need:

- Node 20 or later (22.12 or later to run the tests)
- Typst 0.14 or later, on your PATH
- Optional, for diagrams: mermaid-cli 11 or 12 (`mmdc`) and Chrome

```sh
npm install && npm run build
node bin/mdpdf.js --help
```

To use `mdpdf` as a command from any folder:

```sh
npm link
```

It runs the code in this folder, so after a change run `npm run build`. To install a separate copy instead:

```sh
npm pack --pack-destination /tmp && npm install -g /tmp/rv-md-paper-1.0.0.tgz
```

Run that again after changing the code.

## Use

```sh
mdpdf note.md                                  # writes note.pdf beside note.md
mdpdf lesson.md --type lesson --cue-side right
mdpdf note.md --page-size A5 --font atkinson -o note-a5.pdf
mdpdf plan.md --logo brand.png --toc --watermark Draft
```

## Docs

- [Tutorial](docs/tutorial.md): render a note, then turn it into a lesson.
- [How-to guides](docs/how-to.md): paper, print sizes, diagrams, embeds, export.
- [Reference](docs/reference.md): flags, front matter, Markdown support, layout rules.
- [Explanation](docs/explanation.md): how the pipeline works and why.
