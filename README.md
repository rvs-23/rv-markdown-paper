# rv-md-paper

`mdpdf` turns a Markdown note into a print-quality PDF, with Typst and the rv-md-paper design. Version 1.0.

Two page styles:

- **default**: a regular Obsidian note, in one column.
- **lesson** (Cornell): headings and `:::margin` notes (terms, refs, cue questions) sit in a side column, left or right, beside the text.

Pick one with `type: lesson` in front matter, or `--type lesson`.

## Install

You need:

- Node 20 or later (22.12 or later to run the tests)
- Typst 0.14 or later, on your PATH
- Optional, for diagrams: mermaid-cli 11 (`mmdc`) and Chrome

```sh
npm install && npm run build
node bin/mdpdf.js --help    # or `npm link`, then `mdpdf --help`
```

## Use

```sh
mdpdf note.md                                  # writes note.pdf beside note.md
mdpdf lesson.md --type lesson --cue-side right
mdpdf note.md --page-size A5 --font atkinson -o note-a5.pdf
```

## Docs

- [Tutorial](docs/tutorial.md): render a note, then turn it into a lesson.
- [How-to guides](docs/how-to.md): paper, print sizes, diagrams, embeds, export.
- [Reference](docs/reference.md): flags, front matter, Markdown support, layout rules.
- [Explanation](docs/explanation.md): how the pipeline works and why.
