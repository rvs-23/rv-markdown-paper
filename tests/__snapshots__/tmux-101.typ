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
#let chrome = (locator: [Lesson 05], series: [Developer Foundations], author: none, watermark: none, logo: none, logo-format: none, cover: false)
#let (mdpdf, title-block, sec-heading, step-body, bullet-list, num-list, task-list, icode, imath, marked, struck, tag, url-text, link-note, note, inline-image, missing-ref, file-ref, callout, code-block, md-table, cell-data, figure-image, figure-diagram, display-math, quote-block, hrule, note-embed, margin-note, lesson-row, lesson-qa, summary-row, note-again, note-sep, lead-in, signature, ref-target, xref, anchor, jump, orient, kbd, uline, toc, cover-page) = make(theme, chrome: chrome)
#show: mdpdf
#title-block([tmux 101: keep terminal tasks running], subtitle: none, date: none)

#lesson-row(id: 1, run: [Objective], head-toc: [Objective], level: 2, num: none, head: [Objective], cues: (), rule: true)[
Learn how to keep terminal tasks running in the background\.
]

#lesson-row(id: 2, head-toc: [Assumed], level: 3, num: none, head: [Assumed], cues: (), rule: false)[
#bullet-list(depth: 0, ([Terminal user], [Browser \(e\.g\. Chrome) user], [Programming basics], [tmux installed: #icode("tmux -V") prints a version\. On macOS, #icode("brew install tmux")\; on Linux, your package manager \(#icode("sudo apt install tmux"))\; on Windows, run it inside WSL\.],))
]

#lesson-row(id: 3, run: [Client\-server 101], head-toc: [Client\-server 101], level: 2, num: none, head: [Client\-server 101], cues: (), rule: true)[
You enter a restaurant and sit at a table\. You want something to eat, but you cannot go into the kitchen and make it yourself\. So you look at the menu and make a #emph[request]\. The kitchen holds all the ingredients\. It waits for the request, prepares the #emph[response], and sends it back\. You are the client\; the kitchen is the server\.

In networking, your web browser \(Chrome, Firefox, etc\.) is the client asking for data\. A remote machine in a data centre is the server: it processes the request and sends data back\.

The big advantage of this pattern is that the two sides are decoupled\. For instance, closing the browser tab where you started a Foundry dataset build doesn’t kill the build\. The build runs on a server\.
]

#lesson-row(id: 4, run: [So, why care?], head-toc: [So, why care?], level: 2, num: none, head: [So, why care?], cues: (), rule: true)[
Your terminal is not decoupled\. In a normal terminal, closing the window kills everything running inside it\.

#lead-in[tmux \(terminal multiplexer) brings the client\-server pattern to your terminal:]

#bullet-list(depth: 0, ([#strong[tmux server:] a background process that runs your programs and holds your shells\.], [#strong[tmux client:] the terminal window on your screen, acting purely as a viewer\.],))

Closing your terminal window only kills the viewer \(the client)\. The tmux server keeps your programs running in the background, and you can reconnect later\.

#lead-in[The main advantage is #strong[persistence]\. Your work survives:]

#bullet-list(depth: 0, ([closing a terminal window by accident, or the terminal app crashing], [a dropped SSH connection to a remote machine: the program keeps running on that machine, and you reattach when you reconnect],))

#callout("warning", "WARNING", title: [What tmux does not survive], folded: false, depth: 0)[
The tmux server is still a process on the machine\. A restart or shutdown, including one forced by an OS update, kills it along with everything inside it\.
]
]

#lesson-row(id: 5, run: [Core concepts], head-toc: [Core concepts], level: 2, num: none, head: [Core concepts], cues: (), rule: true)[
#lead-in[tmux runs inside your terminal, so normal keypresses go to your shell \(bash, zsh)\. To send a command to tmux instead, press the #strong[prefix key] first: #icode("Ctrl+b")\. Press #icode("Ctrl+b"), let go, then press the command key\.]

#md-table(("left", "left", "left",), (38, 52.3, 33.3,), (85.5, 475, 118.8,), (([Concept], [Meaning], [How],), ([#strong[Session]], [The overall workspace\. It is what stays alive in the background\.], [#icode("tmux new -s name")],), ([#strong[Window]], [A full screen inside a session, like a browser tab\. The status bar at the bottom lists your windows\.], [#icode("Ctrl+b"), then #icode("c")],), ([#strong[Pane]], [A split section within a window, like splitting a browser tab into side\-by\-side views\.], [#icode("Ctrl+b"), then #icode("%") or #icode("\"")],), ([#strong[Move between panes]], [Put your cursor in another pane\.], [#icode("Ctrl+b"), then an arrow key],), ([#strong[Detach]], [Disconnect from a session without killing it\.], [#icode("Ctrl+b"), then #icode("d")],), ([#strong[List sessions]], [See which sessions are running, and their names\.], [#icode("tmux ls")],), ([#strong[Attach]], [Reconnect to a running session\.], [#icode("tmux attach -t name")],),), words: ((("l", "Concept"), ("t", "sessions")), (("l", "Meaning"), ("t", "background.")), (("l", "How"), ("m", "attach"), ("t", "Ctrl+b,")),), lines: ((("t", "Move between panes"),), (("t", "A full screen inside a session, like a browser tab. The status bar at the bottom lists your windows."),), (("m", "tmux attach -t name"), ("t", "Ctrl+b, then an arrow key")),), can-flip: false)

Every #icode("Ctrl+b") shortcut also has a typed form: press #icode("Ctrl+b"), then #icode(":"), and type the command \(for example, #icode("split-window -h"))\. The steps below list both\.
]

#lesson-row(id: 6, run: [Hands on], head-toc: [Hands on], level: 2, num: none, head: [Hands on], cues: (), rule: true)[
#strong[Goal:] Build a multi\-window, multi\-pane tmux session, then prove it keeps running after you close the terminal\.
]

#lesson-row(id: 7, head-toc: [1\. Create a named session], level: 3, num: "1", head: [Create a named session], cues: (), rule: false)[
#bullet-list(depth: 0, ([#icode("tmux new -s work")], [This is your #strong[session]: the workspace that lives in the background\.],))
]

#lesson-row(id: 8, head-toc: [2\. Start something that keeps running], level: 3, num: "2", head: [Start something that keeps running], cues: (), rule: false)[
#bullet-list(depth: 0, ([#icode("while true; do date; sleep 1; done")], [The time prints once a second\. You will use it later to check whether the session kept running while you were away\.],))
]

#lesson-row(id: 9, head-toc: [3\. Split into left and right], level: 3, num: "3", head: [Split into left and right], cues: (), rule: false)[
#bullet-list(depth: 0, ([#icode("Ctrl+b"), then #icode("%")], [You now have two #strong[panes]\. Your cursor is in the new one on the right, and the clock keeps ticking on the left\.], [#emph[Alternative:] #icode("Ctrl+b"), then #icode(":"), and type #icode("split-window -h")],))
]

#lesson-row(id: 10, head-toc: [4\. Split the right pane into top and bottom], level: 3, num: "4", head: [Split the right pane into top and bottom], cues: (), rule: false)[
#bullet-list(depth: 0, ([#icode("Ctrl+b"), then #icode("\"")], [Three panes\. Your layout is complete\.], [Try #icode("Ctrl+b"), then an arrow key, to move between panes\.], [#emph[Alternative:] #icode("Ctrl+b"), then #icode(":"), and type #icode("split-window -v")],))
]

#lesson-row(id: 11, head-toc: [5\. Create a second window], level: 3, num: "5", head: [Create a second window], cues: (), rule: false)[
#bullet-list(depth: 0, ([#icode("Ctrl+b"), then #icode("c")], [A fresh full screen, like opening a new browser tab inside your session\. The status bar now shows two windows: #icode("0") and #icode("1")\.], [#emph[Alternative:] #icode("Ctrl+b"), then #icode(":"), and type #icode("new-window")],))
]

#lesson-row(id: 12, head-toc: [6\. Switch back to your first window], level: 3, num: "6", head: [Switch back to your first window], cues: (), rule: false)[
#bullet-list(depth: 0, ([#icode("Ctrl+b"), then #icode("p") \(for previous)], [Your three\-pane layout is still there\.], [#emph[Alternative:] #icode("Ctrl+b"), then #icode(":"), and type #icode("select-window -t 0")],))
]

#lesson-row(id: 13, head-toc: [7\. Detach from the session], level: 3, num: "7", head: [Detach from the session], cues: (), rule: false)[
#bullet-list(depth: 0, ([#icode("Ctrl+b"), then #icode("d")], [You are back in your normal terminal\. The #strong[server] keeps everything alive\.], [#emph[Alternative:] #icode("Ctrl+b"), then #icode(":"), and type #icode("detach")],))
]

#lesson-row(id: 14, head-toc: [8\. Close the terminal window], level: 3, num: "8", head: [Close the terminal window], cues: (), rule: false)[
#bullet-list(depth: 0, ([Quit the terminal window completely\. Wait a few seconds\.], [Open a new terminal window and run #icode("tmux ls")\. You should see #icode("work") listed\.],))
]

#lesson-row(id: 15, head-toc: [9\. Reattach], level: 3, num: "9", head: [Reattach], cues: (), rule: false)[
#bullet-list(depth: 0, ([#icode("tmux attach -t work")], [Both windows, all three panes, exactly as you left them\. The clock kept printing the whole time, with no gap in the timestamps\.],))
]

#lesson-row(id: 16, head-toc: [10\. Clean up], level: 3, num: "10", head: [Clean up], cues: (), rule: false)[
#bullet-list(depth: 0, ([#icode("tmux kill-session -t work")], [Sessions stay alive until you end them, so close the ones you no longer need\. Typing #icode("exit") in every pane also ends the session\.],))
]

#lesson-row(id: 17, run: [Knowledge check], head-toc: [Knowledge check], level: 2, num: none, head: [Knowledge check], cues: (), rule: true)[

]

#lesson-qa(id: 18, "1", "ANSWER", [
Nothing\. The tmux server is a local process, so Wi\-Fi is irrelevant\. Your program keeps running\.
])[
You are running a Python program on your laptop through tmux, and your laptop loses Wi\-Fi\. What happens to the program?
]

#lesson-qa(id: 19, "2", "ANSWER", [
It keeps running\. The tmux server runs on the remote machine\; only your SSH connection \(the client side) dropped\. SSH back in and run #icode("tmux attach") to see it\.
])[
You connect to a remote server over SSH, start a long job inside tmux, and your Wi\-Fi drops\. What happens to the job?
]

#lesson-qa(id: 20, "3", "ANSWER", [
tmux runs inside your terminal alongside your shell\. Without a prefix, it cannot tell its own commands apart from normal keypresses meant for bash or zsh\.
])[
Why is the prefix key necessary?
]

#lesson-qa(id: 21, "4", "ANSWER", [
No\. Closing the terminal kills the client \(the viewer)\. The tmux server and your session keep running in the background\.
])[
You close your terminal without detaching first\. Is your session dead?
]

#lesson-qa(id: 22, "5", "ANSWER", [
Run #icode("tmux ls")\. It lists every running session by name\.
])[
You come back after a weekend and cannot remember what you named your session\. How do you find it?
]

#lesson-qa(id: 23, "6", "ANSWER", [
It is gone\. The tmux client and server both run as processes on the machine, and shutting down kills every process\.
])[
What happens to the tmux session when your machine is switched off?
]
