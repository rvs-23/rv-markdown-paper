# Tutorial: from note to lesson

You will render a note, then a lesson, then write a small lesson of your own. Run every command from the repo root. Install first (see the [README](../README.md)). The examples use `mdpdf`; if you did not run `npm link`, write `node bin/mdpdf.js` instead.

## 1. Render a note

```sh
mkdir -p /tmp/out
mdpdf design/claude-design/spark-skew.md -o /tmp/out/skew.pdf
```

The last line says `mdpdf: wrote /tmp/out/skew.pdf`. Open the file. You see one column on parchment paper, with a title, a chart, a diagram and a callout. The file's front matter set the header (`locator`) and footer (`series`).

Change the look with flags. Flags win over front matter:

```sh
mdpdf design/claude-design/spark-skew.md --paper-bg glacier --font atkinson -o /tmp/out/skew-glacier.pdf
```

## 2. Render a lesson

`word-counter.md` starts with `type: lesson`:

```sh
mdpdf design/claude-design/word-counter.md -o /tmp/out/counter.pdf
```

A lesson has a cue column on the left. Look for three things:

- Each `##` heading sits in the cue column, level with its first line of text.
- Short definitions sit under the heading. In the source they are `:::margin` blocks.
- The last band, across the full width, is the summary.

Now see the same grid on the other side, with section numbers:

```sh
mdpdf design/claude-design/tmux-101.md --cue-side right --section-numbers -o /tmp/out/tmux.pdf
```

`tmux-101.md` ends in a knowledge check: six numbered questions, each answered in the cue column.

## 3. Write a lesson

Save this as `/tmp/out/lesson.md`:

````md
---
type: lesson
locator: Lesson 01
series: Spark Basics
---
# Why shuffles are slow

## What a shuffle is

:::margin
**Shuffle** Moving rows between executors so equal keys meet.
:::

A shuffle sends every row to the executor that owns its key. It crosses the network, so it costs far more than a local step.

## What to do about it

Filter early. Fewer rows means less to move.

1. Why does filtering before a join help?

> [!check]- Answer
> Fewer rows cross the network.

> [!summary]
> A shuffle moves rows by key. Filter first to move less.
````

Render it:

```sh
mdpdf /tmp/out/lesson.md -o /tmp/out/lesson.pdf
```

What each part did:

- `type: lesson` switched on the cue column.
- `##` headings became grid rows. The cue sits beside its own section, so it cannot drift.
- `:::margin` put the definition in the cue column.
- A one-item numbered list followed by a folded `> [!check]-` callout became a question with its answer in the cue column.
- `> [!summary]` became the closing band.

Add `--page-size A5` and render again to see the same lesson in print size.

Next: [How-to guides](how-to.md) for specific tasks, [Reference](reference.md) for every option.
