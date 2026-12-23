#import "@local/mdpdf:0.1.0": make
#let theme = (
  type: "lesson",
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
    bodyWidth: 120mm,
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
#let chrome = (locator: [Lesson 12], series: [Python in Practice], author: none, watermark: none, logo: none, logo-format: none, cover: false)
#let (mdpdf, title-block, sec-heading, step-body, bullet-list, num-list, task-list, icode, imath, marked, struck, tag, url-text, link-note, note, inline-image, missing-ref, file-ref, callout, code-block, md-table, cell-data, figure-image, figure-diagram, display-math, quote-block, hrule, note-embed, margin-note, lesson-row, lesson-qa, summary-row, note-again, note-sep, lead-in, signature, ref-target, xref, anchor, jump, orient, kbd, uline, toc, cover-page) = make(theme, chrome: chrome)
#show: mdpdf
#title-block([Python 301: counting words in a 10 GB file], subtitle: none, date: none)

#lesson-row(id: 1, run: [Objective], head-toc: [Objective], level: 2, num: none, head: [Objective], cues: (), rule: true)[
Count word frequencies in a file far larger than memory, using every core, and understand why the result looks the way it does\.
]

#lesson-row(id: 2, head-toc: [Assumed], level: 3, num: none, head: [Assumed], cues: (), rule: false)[
#bullet-list(depth: 0, ([You have written a word counter with a dictionary], [Generators, #icode("with") blocks and #icode("collections.Counter") are familiar], [Python 3\.11 or later, on a machine with at least four cores],))
]

#lesson-row(id: 3, run: [Stream, don't load], head-toc: [Stream, don't load], level: 2, num: none, head: [Stream, don't load], cues: ([
#strong[Generator] A function that #icode("yield")s values one at a time, keeping only its own state in memory\.
], [
How much memory does #icode("f.read()") need for a 10 GB file?
]), rule: true)[
#icode("f.read()") loads the whole file before you count a single word\. Iterating over the file object yields one line at a time instead, so memory stays flat however large the file is\. What still grows is the vocabulary: the counter holds one entry per distinct word, so memory is #imath("O(V)") rather than #imath("O(N)")\.

#code-block(1, "import re\nfrom collections import Counter\n\nWORD = re.compile(r\"[^\\W\\d_]+(?:['’][^\\W\\d_]+)*\")\n\ndef words(path):\n    with open(path, encoding=\"utf-8\") as f:\n        for line in f:\n            for w in WORD.findall(line):\n                yield w.casefold()\n\ncounts = Counter(words(\"corpus.txt\"))", lang: "python", label: "PYTHON", title: "stream.py", cont: ())

#callout("accent", "TIP", title: [casefold, not lower], folded: false, depth: 0)[
#icode("casefold()") also folds characters such as the German ß to ss, so #emph[Straße] and #emph[STRASSE] count as one word\.
]
]

#lesson-row(id: 4, run: [Split the work], head-toc: [Split the work], level: 2, num: none, head: [Split the work], cues: ([
#strong[Map\-reduce] Count each chunk on its own \(map), then add the counters together \(reduce)\.
],), rule: true)[
One process reads and counts at the speed of one core\. Split the file into byte ranges, count each range in its own worker, and add the counters at the end\. #icode("Counter") supports #icode("+"), and addition doesn't care about order, so workers can finish in any order\.

#code-block(2, "---\ntitle: Map-reduce over byte ranges\n---\nflowchart LR\n    F[corpus.txt] --> S[split into<br>byte ranges]\n    S --> W1[worker 1]\n    S --> W2[worker 2]\n    S --> W3[worker n]\n    W1 --> R[sum<br>counters]:::accent\n    W2 --> R\n    W3 --> R\n    R --> T[top k]", lang: "text", label: "MERMAID", title: none, cont: ())

#callout("warning", "WARNING", title: [Chunk boundaries split lines], folded: false, depth: 0)[
A byte range rarely ends on a newline\. Each worker skips to the first line that starts inside its range and reads until the next line would start outside it, so every line is counted exactly once\.
]
]

#lesson-row(id: 5, run: [Why every top ten looks alike], head-toc: [Why every top ten looks alike], level: 2, num: none, head: [Why every top ten looks alike], cues: ([
#strong[Zipf's law] A word's frequency is roughly inversely proportional to its rank\.
],), rule: true)[
Rank the words by frequency and the counts fall away with striking regularity\. In almost any large English text, the frequency at rank #imath("r") follows

#display-math("f(r) \\approx \\frac{C}{r^{s}}, \\qquad s \\approx 1")

so the second word appears about half as often as the first, and the tenth a tenth as often\. That is why #emph[the], #emph[of] and #emph[and] top every list, and why the long tail of rare words is what fills your memory\.

Sorting all #imath("V") distinct words to find the top #imath("k") costs #imath("O(V \\log V)")\. Keeping a heap of the #imath("k") largest costs

#display-math("O(V \\log k)")

#lead-in[which is what #icode("Counter.most_common(k)") does under the hood\.]

#md-table(("left", "left", "left", "left",), (42.6, 31.9, 31.9, 26.6,), (76, 71.3, 31.9, 26.6,), (([Approach], [Memory], [Passes], [Cores],), ([#strong[read\() \+ dict]], [#imath("O(N)")], [#cell-data[1]], [#cell-data[1]],), ([#strong[stream \+ Counter]], [#imath("O(V)")], [#cell-data[1]], [#cell-data[1]],), ([#strong[map\-reduce]], [#imath("O(V)") per worker], [#cell-data[1]], [all],),), words: ((("l", "Approach"), ("t", "Counter")), (("l", "Memory"), ("t", "worker")), (("l", "Passes"), ("m", "1")), (("l", "Cores"), ("m", "1"), ("t", "all")),), lines: ((("t", "stream + Counter"),), (("t", "O(V) per worker"),), (("m", "1"),), (("m", "1"), ("t", "all")),), can-flip: false)
]

#lesson-row(id: 6, run: [Hands on], head-toc: [Hands on], level: 2, num: none, head: [Hands on], cues: (), rule: true)[
#strong[Goal:] Count a 10 GB corpus on all cores and print the top ten\.
]

#lesson-row(id: 7, head-toc: [1\. Find chunk boundaries], level: 3, num: "1", head: [Find chunk boundaries], cues: (), rule: false)[
#code-block(3, "import os\n\ndef chunks(path, n):\n    size = os.path.getsize(path)\n    step = size // n\n    ends = [(i + 1) * step for i in range(n - 1)] + [size]\n    return list(zip([0] + ends[:-1], ends))", lang: "python", label: "PYTHON", title: "chunks.py", cont: ())
]

#lesson-row(id: 8, head-toc: [2\. Count one chunk], level: 3, num: "2", head: [Count one chunk], cues: (), rule: false)[
#code-block(4, "def count_range(args):\n    path, start, end = args\n    c = Counter()\n    with open(path, \"rb\") as f:\n        if start:\n            f.seek(start - 1)\n            f.readline()  # move to the next line start\n        while f.tell() < end:\n            line = f.readline()\n            if not line:\n                break\n            s = line.decode(\"utf-8\", \"replace\")\n            c.update(w.casefold() for w in WORD.findall(s))\n    return c", lang: "python", label: "PYTHON", title: "count.py", cont: ())
]

#lesson-row(id: 9, head-toc: [3\. Run the workers], level: 3, num: "3", head: [Run the workers], cues: (), rule: false)[
#code-block(5, "from multiprocessing import Pool\n\nif __name__ == \"__main__\":\n    jobs = [(\"corpus.txt\", a, b)\n            for a, b in chunks(\"corpus.txt\", os.cpu_count())]\n    with Pool() as pool:\n        total = sum(pool.imap_unordered(count_range, jobs),\n                    Counter())\n    for word, n in total.most_common(10):\n        print(f\"{word:<10}{n:>12,}\")", lang: "python", label: "PYTHON", title: "main.py", cont: ())

#bullet-list(depth: 0, ([#icode("imap_unordered") hands back each counter as soon as its worker finishes\.], [On macOS and Windows the #icode("__main__") guard is required: each worker re\-imports the script\.],))
]

#lesson-row(id: 10, head-toc: [4\. Check the result], level: 3, num: "4", head: [Check the result], cues: (), rule: false)[
#bullet-list(depth: 0, ([Run the single\-process version on a 100 MB sample and compare the two counters with #icode("==")\. They must match exactly\.], [Plot count against rank on log–log axes\. A straight line with a slope near #imath("-1") is Zipf's law\.],))

#figure-image(1, read("/images/zipf.png", encoding: none), width-px: 360, caption: [Count against rank for the 10 GB corpus, on log–log axes\. The dashed line has slope −1\; the top ten are in colour\.])
]

#lesson-row(id: 11, run: [Knowledge check], head-toc: [Knowledge check], level: 2, num: none, head: [Knowledge check], cues: (), rule: true)[

]

#lesson-qa(id: 12, "1", "ANSWER", [
Iteration yields one line at a time, so memory doesn't grow with the file\. Only the vocabulary, #imath("O(V)"), stays in memory\.
])[
Why iterate over the file instead of calling #icode("f.read()")?
]

#lesson-qa(id: 13, "2", "ANSWER", [
Adding counters is associative and commutative, so the total is the same whatever order they are summed in\.
])[
Why can the workers return their counters in any order?
]

#lesson-qa(id: 14, "3", "ANSWER", [
Seeking to #icode("start") and skipping would throw away a whole line that belongs to this chunk\. Starting one byte earlier skips only the newline\.
])[
A chunk starts exactly at the beginning of a line\. Why seek to #icode("start - 1") before skipping?
]

#lesson-qa(id: 15, "4", "ANSWER", [
It keeps a heap of the ten largest, which costs #imath("O(V \\log 10)") instead of #imath("O(V \\log V)")\.
])[
Why doesn't #icode("most_common(10)") sort the whole vocabulary?
]

#summary-row("SUMMARY")[
Stream the file so memory tracks the vocabulary, not the file\. Split it into byte ranges that respect line boundaries, count each in its own process, and sum the counters\. Zipf's law explains why the top of every list looks the same, and a heap finds it in #imath("O(V \\log k)")\.
]
