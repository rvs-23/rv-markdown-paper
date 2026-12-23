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
#let chrome = (locator: [Lesson 07], series: [Guitar, Second Year], author: none, watermark: none, logo: none, logo-format: none, cover: false)
#let (mdpdf, title-block, sec-heading, step-body, bullet-list, num-list, task-list, icode, imath, marked, struck, tag, url-text, link-note, note, inline-image, missing-ref, file-ref, callout, code-block, md-table, cell-data, figure-image, figure-diagram, display-math, quote-block, hrule, note-embed, margin-note, lesson-row, lesson-qa, summary-row, note-again, note-sep, lead-in, signature, ref-target, xref, anchor, jump, orient, kbd, uline, toc, cover-page) = make(theme, chrome: chrome)
#show: mdpdf
#title-block([Guitar 201: the circle of fifths], subtitle: none, date: none)

#lesson-row(id: 1, run: [Objective], head-toc: [Objective], level: 2, num: none, head: [Objective], cues: (), rule: true)[
Use the circle of fifths to work out which chords belong to a key, and why some changes sound like coming home\.
]

#lesson-row(id: 2, head-toc: [Assumed], level: 3, num: none, head: [Assumed], cues: (), rule: false)[
#bullet-list(depth: 0, ([You can play open G, C, D, Em and Am, and change between them in time], [You can read chord diagrams and tab], [Barre chords are new, or still hard\. That's fine\.],))
]

#lesson-row(id: 3, run: [Why fifths], head-toc: [Why fifths], level: 2, num: none, head: [Why fifths], cues: ([
#strong[Interval] The distance between two notes, counted in semitones\. A fifth is seven\.
], [
Why does a fifth sound so stable?
]), rule: true)[
Two notes a fifth apart vibrate in a ratio of almost exactly 3 to 2: every third wave of the higher note lines up with every second wave of the lower one\. That near\-perfect overlap is why a fifth sounds stable, and why it is the strongest move in Western harmony\.

On a guitar in equal temperament, each semitone multiplies the frequency by #imath("2^{1/12}"), so a fifth is

#display-math("\\frac{f_{\\text{fifth}}}{f_{\\text{root}}} = 2^{7/12} \\approx 1.4983 \\approx \\frac{3}{2}")

#lead-in[Stack twelve pure fifths and you almost land back on the note you started from, seven octaves up:]

#imath("(3/2)^{12} \\approx 129.75 \\qquad 2^{7} = 128")

The small gap is the Pythagorean comma\. Equal temperament spreads it across all twelve fifths, so the circle closes exactly\.
]

#lesson-row(id: 4, run: [The circle], head-toc: [The circle], level: 2, num: none, head: [The circle], cues: ([
#strong[Key] A set of seven notes, and the chords built from them, that sound at home together\.
],), rule: true)[
Walk clockwise and each key is a fifth above the last: C, G, D, A, adding one sharp each time\. Walk anticlockwise and you add flats instead\. The inner ring holds each key's relative minor, which uses the same notes\.

#figure-image(1, read("/images/circle-of-fifths.png", encoding: none), width-px: 300, caption: [The circle of fifths\. The shaded slice is the key of G: G, C and D on the outside, Em, Am and Bm inside\.])

#lead-in[Any three neighbours on the outer ring, plus the three minors inside them, are the six chords you will use most in a key\. For G, that is the slice from C to D\.]

#md-table(("left", "left", "left", "left", "left", "left", "left",), (31.9, 5.3, 10.6, 16, 10.6, 5.3, 10.6,), (38, 5.3, 10.6, 16, 10.6, 5.3, 10.6,), (([Degree], [I], [ii], [iii], [IV], [V], [vi],), ([#strong[Key of G]], [G], [Am], [Bm], [C], [D], [Em],), ([#strong[Key of C]], [C], [Dm], [Em], [F], [G], [Am],),), words: ((("l", "Degree"), ("t", "Key")), (("l", "I"), ("t", "G")), (("l", "ii"), ("t", "Am")), (("l", "iii"), ("t", "Bm")), (("l", "IV"), ("t", "C")), (("l", "V"), ("t", "D")), (("l", "vi"), ("t", "Em")),), lines: ((("t", "Key of G"),), (("t", "G"),), (("t", "Am"),), (("t", "Bm"),), (("t", "C"),), (("t", "D"),), (("t", "Em"),),), can-flip: false)

#callout("accent", "TIP", title: [Reading the slice], folded: false, depth: 0)[
The key you are in sits in the middle\. Its left neighbour is IV, its right neighbour is V, and the three minors underneath are ii, vi and iii\.
]
]

#lesson-row(id: 5, run: [Coming home: V to I], head-toc: [Coming home: V to I], level: 2, num: none, head: [Coming home: V to I], cues: ([
Which chord in a key pulls hardest towards home?
],), rule: true)[
V is one step clockwise from home\. Moving from V back to I is one step anticlockwise, and it is the strongest resolution there is: play D and the ear expects G\.

#code-block(1, "---\ntitle: A I–vi–IV–V loop in G, and the pull back home\n---\nsequenceDiagram\n    participant G as G (I)\n    participant Em as Em (vi)\n    participant C as C (IV)\n    participant D as D (V)\n    G->>Em: shares two notes\n    Em->>C: shares two notes\n    C->>D: one step clockwise\n    Note over D: tension\n    D-->>G: resolves home", lang: "text", label: "MERMAID", title: none, cont: ())

#marked[Most pop songs use only the slice: I, IV, V and vi\.] Once you can find the slice for a key, you can play along with most of them\.
]

#lesson-row(id: 6, run: [Hands on], head-toc: [Hands on], level: 2, num: none, head: [Hands on], cues: (), rule: true)[
#strong[Goal:] Play the I–vi–IV–V loop in G, then move it to D using only the circle\.
]

#lesson-row(id: 7, head-toc: [1\. Learn the three minors], level: 3, num: "1", head: [Learn the three minors], cues: (), rule: false)[
#figure-image(2, read("/images/chords-em-am-bm.png", encoding: none), width-px: 330, caption: [Em, Am and Bm\. Numbers are fingers\; the long bar is a barre across the 2nd fret\.])

#bullet-list(depth: 0, ([Em and Am are open chords\. Bm is your first barre: the index finger lies flat across five strings\.], [If Bm buzzes, roll the index finger slightly onto its bony edge\.],))
]

#lesson-row(id: 8, head-toc: [2\. Play the loop in G], level: 3, num: "2", head: [Play the loop in G], cues: (), rule: false)[
#code-block(2, "     G       Em      C       D\ne|---3-------0-------0-------2---|\nB|---0-------0-------1-------3---|\nG|---0-------0-------0-------2---|\nD|---0-------2-------2-------0---|\nA|---2-------2-------3-------x---|\nE|---3-------0-------x-------x---|", lang: "tab", label: "TAB", title: "loop-in-g.tab", cont: ())

#bullet-list(depth: 0, ([One bar each, four strums to a bar, at 70 bpm\.],))
]

#lesson-row(id: 9, head-toc: [3\. Move the loop to D], level: 3, num: "3", head: [Move the loop to D], cues: (), rule: false)[
#bullet-list(depth: 0, ([Find D on the circle\. Its slice runs from G to A, with Em, Bm and F♯m inside\.], [The loop becomes D, Bm, G, A: the same shape on the circle, new chords\.],))
]

#lesson-row(id: 10, head-toc: [4\. Hear the pull], level: 3, num: "4", head: [Hear the pull], cues: (), rule: false)[
#bullet-list(depth: 0, ([Play the loop in D and stop on A\. Notice how unfinished it sounds\.], [Then play D\. That is V to I\.],))
]

#lesson-row(id: 11, run: [Knowledge check], head-toc: [Knowledge check], level: 2, num: none, head: [Knowledge check], cues: (), rule: true)[

]

#lesson-qa(id: 12, "1", "ANSWER", [
D, A and E: A with its neighbours on either side\.
])[
Which three major chords make up the key of A?
]

#lesson-qa(id: 13, "2", "ANSWER", [
Equal temperament makes every semitone #imath("2^{1/12}"), so a fifth is #imath("2^{7/12} \\approx 1.4983"), a hair under 1\.5\. That keeps twelve fifths equal to seven octaves\.
])[
Why is a fifth close to 3 : 2, but not exactly?
]

#lesson-qa(id: 14, "3", "ANSWER", [
Am, the minor inside C on the inner ring\.
])[
In the key of C, what is the vi chord?
]

#summary-row("SUMMARY")[
Each step clockwise is a fifth up\. A key is a slice of three neighbours and the minors inside them: I in the middle, IV to the left, V to the right\. V to I is the strongest move home, and I, vi, IV, V covers most songs\.
]
