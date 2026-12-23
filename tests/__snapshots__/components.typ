#import "@local/mdpdf:0.1.0": make
#let theme = (
  type: "default",
  cueSide: "left",
  orientation: "portrait",
  lang: "en",
  devanagariScale: 1.1em,
  strongWeight: 600,
  emphasisWeight: none,
  c: (
    paper: rgb("#F5EEDD"),
    p7: rgb("#E4DDCE"),
    p10: rgb("#DCD6C7"),
    p11: rgb("#DAD4C5"),
    p21: rgb("#C2BCAF"),
    acc: rgb("#DB3C2F"),
    accText: rgb("#B72119"),
    cont: rgb("#FFDED9"),
    onCont: rgb("#540001"),
    k0: rgb("#11131A"),
    k1: rgb("#2A2D36"),
    k2: rgb("#4A4D57"),
    k3: rgb("#686C76"),
    k4: rgb("#8B8E97"),
  ),
  f: (
    text: ("Google Sans Flex", "Noto Sans Devanagari", "Noto Sans Kannada", "DejaVu Sans Mono", "New Computer Modern Math", "Noto Sans Symbols 2", "Noto Emoji"),
    heading: ("Google Sans Flex Heading", "Google Sans Flex", "Noto Sans Devanagari", "Noto Sans Kannada", "DejaVu Sans Mono", "New Computer Modern Math", "Noto Sans Symbols 2", "Noto Emoji"),
    display: ("Google Sans Flex Display", "Google Sans Flex", "Noto Sans Devanagari", "Noto Sans Kannada", "DejaVu Sans Mono", "New Computer Modern Math", "Noto Sans Symbols 2", "Noto Emoji"),
    mono: ("Google Sans Code", "Noto Sans Devanagari", "Noto Sans Kannada", "DejaVu Sans Mono", "New Computer Modern Math", "Noto Sans Symbols 2", "Noto Emoji"),
    serif: ("Instrument Serif", "Google Sans Flex", "Noto Sans Devanagari", "Noto Sans Kannada", "DejaVu Sans Mono", "New Computer Modern Math", "Noto Sans Symbols 2", "Noto Emoji"),
    serifWeight: 400,
    monoAdvance: 0.6,
    ascender: 0.966,
    descender: 0.286,
  ),
  t: (
    title: (
      size: 24pt,
      leading: 30pt,
      weight: 400,
      tracking: -0.01em,
      fill: rgb("#11131A"),
      font: "display",
      caps: false,
      italic: false,
    ),
    subtitle: (
      size: 15pt,
      leading: 19pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#4A4D57"),
      font: "serif",
      caps: false,
      italic: true,
    ),
    date: (
      size: 8.5pt,
      leading: 12pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#686C76"),
      font: "text",
      caps: false,
      italic: false,
    ),
    h2: (
      size: 16pt,
      leading: 21pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#11131A"),
      font: "heading",
      caps: false,
      italic: false,
    ),
    h2Cue: (
      size: 13pt,
      leading: 17pt,
      weight: 500,
      tracking: 0em,
      fill: rgb("#11131A"),
      font: "heading",
      caps: false,
      italic: false,
    ),
    numeral: (
      size: 32pt,
      leading: 26pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#DB3C2F"),
      font: "serif",
      caps: false,
      italic: true,
    ),
    h3: (
      size: 11pt,
      leading: 15pt,
      weight: 500,
      tracking: 0em,
      fill: rgb("#11131A"),
      font: "text",
      caps: false,
      italic: false,
    ),
    h4: (
      size: 8pt,
      leading: 11pt,
      weight: 500,
      tracking: 0.08em,
      fill: rgb("#4A4D57"),
      font: "text",
      caps: true,
      italic: false,
    ),
    h5: (
      size: 10.5pt,
      leading: 15pt,
      weight: 500,
      tracking: 0em,
      fill: rgb("#11131A"),
      font: "text",
      caps: false,
      italic: false,
    ),
    h6: (
      size: 10.5pt,
      leading: 15pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#4A4D57"),
      font: "text",
      caps: false,
      italic: true,
    ),
    body: (
      size: 10.5pt,
      leading: 15pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#11131A"),
      font: "text",
      caps: false,
      italic: false,
    ),
    callout: (
      size: 10pt,
      leading: 14pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#11131A"),
      font: "text",
      caps: false,
      italic: false,
    ),
    calloutTitle: (
      size: 10pt,
      leading: 14pt,
      weight: 500,
      tracking: 0em,
      fill: rgb("#11131A"),
      font: "text",
      caps: false,
      italic: false,
    ),
    tableText: (
      size: 9.5pt,
      leading: 13pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#11131A"),
      font: "text",
      caps: false,
      italic: false,
    ),
    tableData: (
      size: 8.5pt,
      leading: 13pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#11131A"),
      font: "mono",
      caps: false,
      italic: false,
    ),
    caption: (
      size: 8.5pt,
      leading: 12pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#686C76"),
      font: "text",
      caps: false,
      italic: false,
    ),
    cue: (
      size: 8.5pt,
      leading: 12pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#686C76"),
      font: "text",
      caps: false,
      italic: false,
    ),
    cueTerm: (
      size: 8.5pt,
      leading: 12pt,
      weight: 500,
      tracking: 0em,
      fill: rgb("#4A4D57"),
      font: "text",
      caps: false,
      italic: false,
    ),
    footnote: (
      size: 8pt,
      leading: 11.5pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#4A4D57"),
      font: "text",
      caps: false,
      italic: false,
    ),
    label: (
      size: 7pt,
      leading: 9pt,
      weight: 500,
      tracking: 0.08em,
      fill: rgb("#4A4D57"),
      font: "text",
      caps: true,
      italic: false,
    ),
    code: (
      size: 8.5pt,
      leading: 12.5pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#11131A"),
      font: "mono",
      caps: false,
      italic: false,
    ),
    codeTitle: (
      size: 7.5pt,
      leading: 10pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#2A2D36"),
      font: "mono",
      caps: false,
      italic: false,
    ),
    codeLang: (
      size: 6.5pt,
      leading: 10pt,
      weight: 500,
      tracking: 0.08em,
      fill: rgb("#686C76"),
      font: "text",
      caps: true,
      italic: false,
    ),
    header: (
      size: 9pt,
      leading: 12pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#686C76"),
      font: "text",
      caps: false,
      italic: false,
    ),
    footerSeries: (
      size: 8pt,
      leading: 10pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#686C76"),
      font: "text",
      caps: false,
      italic: false,
    ),
    footerAuthor: (
      size: 7.5pt,
      leading: 10pt,
      weight: 500,
      tracking: 0.1em,
      fill: rgb("#686C76"),
      font: "text",
      caps: true,
      italic: false,
    ),
    folio: (
      size: 12pt,
      leading: 12pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#B72119"),
      font: "serif",
      caps: false,
      italic: true,
    ),
    figLabel: (
      size: 11pt,
      leading: 12pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#B72119"),
      font: "serif",
      caps: false,
      italic: true,
    ),
    eqNumber: (
      size: 11pt,
      leading: 12pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#B72119"),
      font: "serif",
      caps: false,
      italic: true,
    ),
    listNumeral: (
      size: 12pt,
      leading: 15pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#B72119"),
      font: "serif",
      caps: false,
      italic: true,
    ),
    h2Numeral: (
      size: 18pt,
      leading: 21pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#DB3C2F"),
      font: "serif",
      caps: false,
      italic: true,
    ),
    h3Numeral: (
      size: 13pt,
      leading: 15pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#B72119"),
      font: "serif",
      caps: false,
      italic: true,
    ),
    answer: (
      size: 8.5pt,
      leading: 12pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#4A4D57"),
      font: "text",
      caps: false,
      italic: false,
    ),
    summaryText: (
      size: 10pt,
      leading: 14.5pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#540001"),
      font: "text",
      caps: false,
      italic: false,
    ),
    runHead: (
      size: 8.5pt,
      leading: 15pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#686C76"),
      font: "text",
      caps: false,
      italic: false,
    ),
    mathDisplay: (
      size: 12pt,
      leading: 15pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#11131A"),
      font: "text",
      caps: false,
      italic: false,
    ),
    signature: (
      size: 20pt,
      leading: 24pt,
      weight: 400,
      tracking: 0em,
      fill: rgb("#2A2D36"),
      font: "serif",
      caps: false,
      italic: true,
    ),
  ),
  s: (
    paragraph: 3mm,
    block: 4.5mm,
    figureAbove: 5mm,
    captionAbove: 2.5mm,
    h2: (9mm, 2.5mm),
    h3: (6mm, 1.5mm),
    h4: (5mm, 1.5mm),
    h5: (4mm, 1mm),
    h6: (4mm, 1mm),
    signatureAbove: 9mm,
    signatureGap: 1.5mm,
    subtitleAbove: 1mm,
    dateAbove: 2mm,
    listItem: 1.2mm,
    listAbove: 2mm,
    rowGap: 4.5mm,
    rowGapH3: 6mm,
    qaAnswerGap: 1mm,
    numeralBelow: 2.5mm,
    h3NumeralGap: 1.6mm,
    h2NumeralGap: 3mm,
    bulletColumn: 5mm,
    numeralColumn: 6mm,
    hrWidth: 24mm,
    hrStroke: 0.75pt,
    hrAround: 6mm,
  ),
  page: (
    width: 210mm,
    height: 297mm,
    top: 24mm,
    side: 22mm,
    headerTop: 11mm,
    footerBottom: 10mm,
    footerGap: 3.5mm,
    textWidth: 166mm,
    bodyWidth: 166mm,
  ),
  lesson: (
    cue: 40mm,
    gutter: 6mm,
    sectionAbove: 9mm,
    hairline: 0.5pt,
    sectionBelow: 3.5mm,
    cueGap: 3mm,
    cueStack: 2.5mm,
    runHeadZone: 12mm,
    summaryAbove: 9mm,
    summaryRule: 0.75pt,
    summaryOutset: 4.5mm,
    summaryInsetTop: 4mm,
    summaryInsetBottom: 4.5mm,
  ),
  comp: (
    calloutRule: 1.5pt,
    calloutInset: (3.2mm, 4.5mm, 3.5mm, 4.2mm),
    calloutLabelGap: 1.5mm,
    calloutTitleGap: 0.5mm,
    calloutFoldGap: 3mm,
    codeStripInset: (1.5mm, 4.5mm),
    codePanelInset: (3.2mm, 4.5mm),
    codeWholeBelow: 12,
    tableHeadRule: 0.75pt,
    tableRowRule: 0.5pt,
    tableCellY: 1.6mm,
    tableColumnGap: 4mm,
    tableNarrowSize: 8pt,
    taskBox: 2.9mm,
    taskStroke: 0.75pt,
    taskGap: 2.6mm,
    taskApart: 1.4mm,
    taskTick: 1pt,
    taskDrop: 0.8pt,
    taskLift: 0.3,
    taskTickPath: ((0.22, 0.52), (0.42, 0.72), (0.78, 0.28)),
    inlineImageHeight: 1em,
    captionLinesReserved: 3,
    tableNarrowFrom: 6,
    tableWholeBelow: 9,
    tableKeepRows: 3,
    tableFloorSize: 6.5pt,
    tableCardRow: 0.9,
    tableShrinkTo: 0.8,
    tableParagraphGap: 1mm,
    footnoteNumberGap: 1.2mm,
    quoteRule: 0.75pt,
    quoteInset: 4.2mm,
    embedRule: 0.75pt,
    embedInset: 4.2mm,
    embedLabelGap: 1.5mm,
    footnoteRuleWidth: 30mm,
    footnoteRule: 0.5pt,
    footnoteNumberColumn: 3.5mm,
    footnoteUrlSize: 7.5pt,
    footnoteClearance: 5mm,
    footnoteApart: 0.8mm,
    figureLabelColumn: 12mm,
    pxPerInch: 96,
    linkUnderline: 0.5pt,
    linkOffset: 2pt,
    markPadX: 0.6mm,
    inlineCodePadX: 0.7mm,
    inlineCodeScale: 0.86em,
    inlineMathScale: 1.05em,
    keepWithNext: 64pt,
    logoHeight: 7mm,
    watermarkSize: 110pt,
    watermarkAngle: -30deg,
    watermarkFill: rgb("#DAD4C5"),
    kbdStroke: 0.5pt,
    kbdRadius: 1.5pt,
    tocIndent: 6mm,
    tocBelow: 6mm,
    coverTitleAt: 0.38,
  ),
  looks: (
    neutral: (
      fill: rgb("#E4DDCE"),
      nestedFill: rgb("#DAD4C5"),
      rule: rgb("#686C76"),
      label: rgb("#4A4D57"),
      code: rgb("#DAD4C5"),
      ink: rgb("#11131A"),
    ),
    accent: (
      fill: rgb("#E4DDCE"),
      nestedFill: rgb("#DAD4C5"),
      rule: rgb("#DB3C2F"),
      label: rgb("#B72119"),
      code: rgb("#DAD4C5"),
      ink: rgb("#11131A"),
    ),
    warning: (
      fill: rgb("#DAD4C5"),
      nestedFill: rgb("#C2BCAF"),
      rule: rgb("#11131A"),
      label: rgb("#2A2D36"),
      code: none,
      ink: rgb("#11131A"),
    ),
    inverted: (
      fill: rgb("#11131A"),
      nestedFill: rgb("#11131A"),
      rule: rgb("#11131A"),
      label: rgb("#C2BCAF"),
      code: rgb("#2A2D36"),
      ink: rgb("#F5EEDD"),
    ),
  ),
  glyphs: (
    continuation: "↪",
    missing: "↳ ",
    bullet: "–",
  ),
  labels: (
    figure: "Fig.",
    continued: "continued",
    contents: "contents",
  ),
)
#let chrome = (locator: [notes], series: [vault], author: "Rv", watermark: none, logo: none, logo-format: none, cover: false)
#let (mdpdf, title-block, sec-heading, step-body, bullet-list, num-list, task-list, icode, imath, marked, struck, tag, url-text, link-note, note, inline-image, missing-ref, file-ref, callout, code-block, md-table, cell-data, figure-image, figure-diagram, display-math, quote-block, hrule, note-embed, margin-note, lesson-row, lesson-qa, summary-row, note-again, note-sep, lead-in, signature, ref-target, xref, anchor, jump, orient, kbd, uline, toc, cover-page) = make(theme, chrome: chrome)
#show: mdpdf
#title-block([Obsidian components], subtitle: [Every element mdpdf sets, beside the Markdown that produces it], date: [2 November 2026])

#sec-heading(2, num: none, keep: true, toc: [Main section])[Main section]

#sec-heading(3, num: none, keep: true, toc: [Subsection])[Subsection]

#sec-heading(4, num: none, keep: true)[Label level]

#sec-heading(5, num: none, keep: true)[Fifth level]

#sec-heading(6, num: none, keep: true)[Sixth level]

The slowest task read 9\.1 GB of shuffle data, #strong[forty times] the median, while #emph[nothing else] on the node was #emph[#strong[busy]]\. #struck[Executor memory] was not the cause\; #marked[the partition was]\. The fix touched #icode("spark.sql.adaptive") only and took #imath("S = n_{max}/\\bar n") from 76 to 3\. Background is in Adaptive Query Execution #tag("spark"), and every threshold is in the #link-note("https://spark.apache.org/docs/latest/sql-performance-tuning.html")[tuning guide]#note-sep()#note("mdpdf-fn-2")[Ordinary footnotes and link footnotes share one numbering\.], with defaults for 3\.5\. Hidden

#sec-heading(2, num: none, keep: true, toc: [Lists and tasks])[Lists and tasks]

#bullet-list(depth: 0, ([Shuffle read size

#bullet-list(depth: 1, ([per task, from the task table], [per stage, from the summary],))], [Spill to disk],))

#num-list(depth: 0, start: 1, ([Measure the ratio], [Try the cheapest fix

#num-list(depth: 1, start: 1, ([AQE skew join], [broadcast],))], [Measure again],))

#task-list(depth: 0, ((done: true, body: [Ratio measured on a 1% sample]), (done: false, body: [Fix applied

#task-list(depth: 1, ((done: true, body: [AQE skew join enabled]),))]),))

#quote-block[
A stage is only as fast as its slowest task\. Every tuning guide says so, and every incident review finds it out again\.

#quote-block[
Nested quotes add a rule\.
]
]

#sec-heading(2, num: none, keep: true, toc: [Blocks])[Blocks]

#note-embed("Spark shuffle basics › Exchange")[
An exchange is the boundary between two stages\. Every row is hashed on the shuffle key and written to the partition that hash selects, so rows with the same key always meet on the same executor\.

#sec-heading(4, num: none, keep: false)[Why it costs]

Rows cross the network\.
]

#missing-ref("Missing note")

#code-block(1, "def skew_ratio(sizes):\n    # largest partition over the mean\n    return max(sizes) / (sum(sizes) / len(sizes))", lang: "python", label: "PYTHON", title: "skew.py", cont: ())

#code-block(2, "def skew_report(df, key, partitions=200):\n    sizes = df.repartition(partitions,\n      key).groupBy(F.spark_partition_id().alias(\"pid\")).count()\n    a = 1\n    b = 2\n    c = 3\n    d = 4\n    e = 5\n    f = 6\n    g = 7\n    h = 8\n    i = 9\n    j = 10\n    k = 11\n    return sizes", lang: "pyspark", label: "PYSPARK", title: "skew_report.py", cont: ((3, 4),))

#code-block(3, "plain block, no strip", lang: none, label: none, title: none, cont: ())

#md-table(("left", "right", "right", "right",), (47.9, 45.9, 26.6, 26.6,), (47.9, 45.9, 26.6, 28.5,), (([Partition], [Rows], [Share], [Spill],), ([#strong[117]], [#cell-data[9,120,400]], [#cell-data[38\.0%]], [9\.1 GB],), ([#strong[116]], [#cell-data[118,900]], [#cell-data[0\.5%]], [#cell-data[0]],), ([Median], [#cell-data[119,050]], [#cell-data[0\.5%]], [#cell-data[0]],),), words: ((("l", "Partition"), ("t", "Median")), (("l", "Rows"), ("m", "9,120,400")), (("l", "Share"), ("m", "38.0%")), (("l", "Spill"), ("t", "9."), ("m", "0")),), lines: ((("t", "Median"),), (("m", "9,120,400"),), (("m", "38.0%"),), (("t", "9.1 GB"), ("m", "0")),), can-flip: true)

#display-math("S = \\frac{\\max_i n_i}{\\bar n}")

#figure-image(1, read("/attachments/spark-ui.png", encoding: none), width-px: 320, caption: [Task table in the Spark UI, sorted by shuffle read size\.])

#figure-image(2, read("/attachments/spark-ui.png", encoding: none), width-px: 200, caption: none)

#file-ref("recording.mp3")

#sec-heading(2, num: none, keep: true, toc: [Callouts])[Callouts]

#callout("neutral", "NOTE", title: none, folded: false, depth: 0)[
AQE needs Spark 3\.0 or later\. Splitting skewed join partitions needs 3\.2\.
]

#callout("accent", "QUESTION", title: [Is the key really hot?], folded: false, depth: 0)[
Group by the key and sort by count before you change any configuration\.
]

#callout("warning", "BUG", title: none, folded: false, depth: 0)[
#icode("spark_partition_id()") reports the input partition if it runs before the repartition\.
]

#callout("inverted", "ERROR", title: none, folded: false, depth: 0)[
Salting changes results for aggregates that can't be combined, such as exact #icode("percentile")s\.
]

#callout("accent", "FAQ", title: [Why does AQE skip broadcast joins?], folded: true, depth: 0)[

]

#callout("neutral", "EXAMPLE", title: none, folded: false, depth: 0)[
Run the report on March orders first\; it's the month with the worst skew\.

#callout("neutral", "INFO", title: none, folded: false, depth: 1)[
March includes the spring sale, when one reseller places a third of all orders\.
]
]

#margin-note[
In the default layout a margin note sets as a quiet aside\.
]

#hrule()

Final paragraph after the rule\.
