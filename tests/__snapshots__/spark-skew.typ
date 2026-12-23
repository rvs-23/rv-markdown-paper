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
#let chrome = (locator: [Spark \/ Performance], series: [Data Engineering Notes], author: none, watermark: none, logo: none, logo-format: none, cover: false)
#let (mdpdf, title-block, sec-heading, step-body, bullet-list, num-list, task-list, icode, imath, marked, struck, tag, url-text, link-note, note, inline-image, missing-ref, file-ref, callout, code-block, md-table, cell-data, figure-image, figure-diagram, display-math, quote-block, hrule, note-embed, margin-note, lesson-row, lesson-qa, summary-row, note-again, note-sep, lead-in, signature, ref-target, xref, anchor, jump, orient, kbd, uline, toc, cover-page) = make(theme, chrome: chrome)
#show: mdpdf
#title-block([Partition skew in Spark], subtitle: [Why one task runs for forty minutes while the other 199 finish in seconds], date: none)

A Spark stage is only as fast as its slowest task\. When one key owns a large share of the rows, the shuffle sends all of them to the same partition, and one executor does the work the cluster was meant to share\. This note collects how I spot skew, how I measure it, and the three fixes I reach for, in the order I try them\.

#callout("neutral", "NOTE", title: none, folded: false, depth: 0)[
Everything here assumes Spark 3\.4 or later with Adaptive Query Execution switched on\. On older versions, skip straight to salting\.
]

#sec-heading(2, num: none, keep: true, toc: [How skew shows up])[How skew shows up]

The first sign is usually the progress bar: 199 of 200 tasks done and one still running\. #marked[The task that's left isn't slow because its machine is slow]\; it is slow because it was handed far more data than its neighbours\.

#sec-heading(3, num: none, keep: true, toc: [In the Spark UI])[In the Spark UI]

#bullet-list(depth: 0, ([Sort the stage's task table by #strong[Shuffle Read Size], not by duration\. Duration also catches GC pauses and slow nodes\.], [Compare the max to the median in the summary metrics\. A ratio above 5 is worth a look\; above 20 is skew\.], [Check #strong[Spill \(Disk)]\. A skewed task almost always spills, because its partition no longer fits in execution memory\.],))

#figure-image(1, read("/images/partition-skew.png", encoding: none), width-px: 1881, caption: [Rows per shuffle partition after #icode("groupBy(\"customer_id\")") on the March orders table\. One partition holds 38% of all rows\.])

#sec-heading(3, num: none, keep: true, toc: [Measuring it])[Measuring it]

I track one number, the skew ratio: the largest partition divided by the mean partition\. It turns "that task looks slow" into something I can compare before and after a fix\.

#display-math("S = \\frac{\\max_i n_i}{\\bar{n}}")

where #imath("n_i") is the row count of partition #imath("i") and #imath("\\bar{n}") the mean over all partitions\. A perfectly balanced shuffle has #imath("S = 1")\. The orders table in Fig\. 1 sits at #imath("S = 76")\.

#code-block(1, "from pyspark.sql import functions as F\n\ndef skew_ratio(df, key, partitions=200):\n    sizes = (df.repartition(partitions, key)\n               .groupBy(F.spark_partition_id().alias(\"pid\"))\n               .count())\n    row = sizes.agg(F.max(\"count\").alias(\"max\"),\n                    F.avg(\"count\").alias(\"mean\")).first()\n    return row[\"max\"] / row[\"mean\"]", lang: "pyspark", label: "PYSPARK", title: "skew_report.py", cont: ())

Run it on a sample first\. On the full table it triggers the same shuffle you are trying to diagnose\.

#callout("warning", "WARNING", title: none, folded: false, depth: 0)[
#icode("spark_partition_id()") reports the partitioning at the moment it runs\. Call it after the repartition, or every row reports the partition it was read from\.
]

#md-table(("left", "left", "left", "left",), (42.8, 61.8, 38, 33.3,), (61.8, 90.3, 71.3, 61.8,), (([Fix], [Applies to], [Cost], [Change],), ([#strong[AQE skew join]], [sort\-merge joins], [none], [3 config keys],), ([#strong[Broadcast]], [small side \< 100 MB], [executor memory], [1 hint],), ([#strong[Salting]], [aggregations, joins], [1 extra shuffle], [query rewrite],),), words: ((("l", "Fix"), ("t", "Broadcast")), (("l", "Applies"), ("t", "aggregations,")), (("l", "Cost"), ("t", "executor")), (("l", "Change"), ("t", "rewrite")),), lines: ((("t", "AQE skew join"),), (("t", "small side < 100 MB"),), (("t", "executor memory"),), (("t", "3 config keys"),),), can-flip: true, pre: [
#sec-heading(2, num: none, keep: true, toc: [Three fixes, in order])[Three fixes, in order]

#lead-in[Each fix costs more than the one before it, so I try them in this order and stop at the first one that brings #imath("S") under 5\.]
])

#sec-heading(3, num: "1", keep: true, toc: [1\. Let AQE split the partition])[Let AQE split the partition]

#step-body[
Adaptive Query Execution can spot a skewed partition at runtime and split it into several smaller tasks\. It only does this for sort\-merge joins, and only when the partition is both five times the median and larger than 256 MB\.#note("mdpdf-fn-1")[Both thresholds are configurable\; the defaults quoted here are from Spark 3\.5\. Joins with a broadcast side are never split, because they have no skewed shuffle to split\.]

#code-block(2, "spark.sql.adaptive.enabled                                   true\nspark.sql.adaptive.skewJoin.enabled                          true\nspark.sql.adaptive.skewJoin.skewedPartitionFactor            5\nspark.sql.adaptive.skewJoin.skewedPartitionThresholdInBytes  256m", lang: "conf", label: "CONF", title: "spark-defaults.conf", cont: ())
]

#sec-heading(3, num: "2", keep: true, toc: [2\. Broadcast the small side])[Broadcast the small side]

#step-body[
If the other side of the join is small, skip the shuffle altogether\. A broadcast join copies the small table to every executor, so the hot key never has to move\. #marked[This is the cheapest fix when it applies], and it applies more often than you'd expect: dimension tables are usually small\.

#code-block(3, "orders.join(F.broadcast(customers), \"customer_id\")", lang: none, label: none, title: none, cont: ())
]

#sec-heading(3, num: "3", keep: true, toc: [3\. Salt the hot key])[Salt the hot key]

#step-body[
Salting appends a random number to the key, so one hot key becomes sixteen smaller ones\. You then aggregate twice: first on the salted key, which spreads the work, then on the original key, which combines the partial results\.

#code-block(4, "---\ntitle: Two-pass aggregation with a salted key. The first shuffle spreads the hot\n  key over sixteen partitions; the second combines at most sixteen rows per key.\n---\nflowchart LR\n    O[orders<br>24 M rows] -->|salt| S[salted<br>key + 0–15] -->|shuffle 1|\n      P[partial<br>≤ 16 per key] -->|shuffle 2| T[totals<br>1 per key]:::accent", lang: "text", label: "MERMAID", title: none, cont: ((3, 0), (7, 4)))

#code-block(5, "SALT = 16  # pieces per hot key\n\nsalted = orders.withColumn(\"salt\", (F.rand() * SALT).cast(\"int\"))\n\npartial = (salted.groupBy(\"customer_id\", \"salt\")\n                 .agg(F.sum(\"amount\").alias(\"amount\")))\n\ntotals = (partial.groupBy(\"customer_id\")\n                 .agg(F.sum(\"amount\").alias(\"amount\")))", lang: "pyspark", label: "PYSPARK", title: "salted_totals.py", cont: ())

#callout("accent", "TIP", title: [Pick the salt from the data], folded: false, depth: 0)[
Sixteen is a guess\. Divide the hot key's row count by the median partition size and round up\; that's how many pieces it needs to look like everyone else\.
]

#callout("inverted", "DANGER", title: none, folded: false, depth: 0)[
Two\-pass salting only works for aggregates you can combine\. #icode("sum"), #icode("count"), #icode("min") and #icode("max") survive it\. #icode("avg") does not unless you carry sum and count separately, and exact percentiles do not survive at all\.
]
]

#sec-heading(2, num: none, keep: true, toc: [Before shipping a fix])[Before shipping a fix]

#task-list(depth: 0, ((done: true, body: [Skew ratio measured on a 1% sample]), (done: true, body: [AQE skew join enabled in the job config]), (done: false, body: [Broadcast threshold checked against the size of #icode("customers")]), (done: false, body: [Salted totals compared with unsalted totals on one day of data]), (done: false, body: [Stage re\-run, slowest task within 3× the median]),))

#sec-heading(2, num: none, keep: true, toc: [Related])[Related]

Spark shuffle basics, Adaptive Query Execution, and Join strategies in Spark SQL\.
