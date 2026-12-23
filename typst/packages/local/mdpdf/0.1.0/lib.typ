// mdpdf template. A generated document calls `make(theme)` and destructures the
// returned functions; every value comes from the theme, which src/theme.ts
// resolves from tokens/tokens.json. Nothing here hard-codes a colour or size.
//
// Two page styles share these functions: `default` (one column, an Obsidian note)
// and `lesson` (Cornell: headings and margin notes in a cue column beside the body).
#import "@preview/mitex:0.2.8": mimath, mi

/// Builds the template from a theme and the page chrome.
///
/// Args:
///   th: The resolved theme dictionary (see src/theme.ts).
///   chrome: What every page prints around the text: locator, series, author,
///     watermark, logo (its bytes, or base64) and logo-format; and cover, true when page 1 is a
///     cover, so numbering starts at 1 on the page after it.
#let make(th, chrome: (:)) = {
  let c = th.c
  let t = th.t
  let s = th.s
  let k = th.comp
  let L = th.lesson
  let lesson = th.type == "lesson"
  let cue-left = th.cueSide == "left"
  let asc = th.f.ascender
  let desc = th.f.descender
  let body = t.body

  // Line box is the font's ascender + descender; the rest of the pitch is leading.
  let lead(r) = r.leading - (asc + desc) * r.size
  let hl(r) = lead(r) / 2
  // A CSS-style gap between two line boxes: the margin plus both half-leadings.
  let gap(m, a: body, b: body) = m + hl(a) + hl(b)

  let style(r, it) = text(
    font: th.f.at(r.font),
    size: r.size,
    weight: r.weight,
    tracking: r.tracking,
    fill: r.fill,
    style: if r.italic { "italic" } else { "normal" },
    if r.caps { upper(it) } else { it },
  )
  // Block-level text in a role, with the role's own leading.
  let para(r, it) = {
    set par(leading: lead(r), spacing: gap(s.paragraph, a: r, b: r))
    style(r, it)
  }
  // Parts stacked with exact gaps: `(gap, content)` pairs (or bare content for no
  // gap). Paragraph spacing collapses to the larger of two neighbours, so a gap
  // smaller than a paragraph's needs its own row. Grid rows still break across pages.
  let vstack(..parts) = grid(columns: (100%,), ..parts.pos().filter(p => p != none).map(p => {
    if type(p) == array { block(inset: (top: p.at(0)), above: 0pt, below: 0pt, width: 100%, p.at(1)) } else { p }
  }))
  // Sets the first line's top edge as if it were body text (or text of `size`), so a
  // marker or cue in another size shares its first baseline when both are top-aligned.
  let on-body-line(r, it, size: body.size) = {
    set text(top-edge: asc * size, bottom-edge: -desc * r.size)
    set par(leading: r.leading - asc * size - desc * r.size)
    it
  }
  // A fixed-width inline label sitting on the text baseline (an inline box rests
  // on its bottom edge, so the bottom edge must be the baseline).
  let ibox(w, it) = box(width: w, text(bottom-edge: "baseline", it))
  // A line box exactly `r.leading` tall, centred like CSS line-height, for display
  // type whose glyph box is taller than its leading (the 32/26 section numeral).
  let css-line(r, it) = text(top-edge: hl(r) + asc * r.size, bottom-edge: -(hl(r) + desc * r.size), it)
  let pad3(n) = if n < 10 { "00" + str(n) } else if n < 100 { "0" + str(n) } else { str(n) }

  // Typst source can't hold raw bytes, so a PDF diagram and a logo from outside the
  // vault arrive as base64.
  let b64-decode(s) = {
    let alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
    let index = (:)
    for (i, ch) in alphabet.clusters().enumerate() { index.insert(ch, i) }
    let cs = s.clusters()
    let out = ()
    for i in range(0, cs.len(), step: 4) {
      let v = cs.slice(i, i + 4).map(ch => index.at(ch, default: 0))
      let n = v.at(0).bit-lshift(18).bit-or(v.at(1).bit-lshift(12)).bit-or(v.at(2).bit-lshift(6)).bit-or(v.at(3))
      out.push(n.bit-rshift(16).bit-and(255))
      if cs.at(i + 2) != "=" { out.push(n.bit-rshift(8).bit-and(255)) }
      if cs.at(i + 3) != "=" { out.push(n.bit-and(255)) }
    }
    bytes(out)
  }

  // Keep what follows together: an invisible unbreakable block of height `h` moves
  // to the next page when it doesn't fit, then steps back. Layout-only, so it
  // always converges (a position query plus pagebreak oscillates). `above` is the
  // spacing the kept element wants; the element itself then sets above: 0pt.
  let need(h, above: 0pt) = {
    block(height: h, width: 100%, breakable: false, above: above, below: 0pt)
    v(-h)
  }

  // Code backgrounds come from the surrounding block: a stack, so a nested callout
  // restores its parent's colour when it ends.
  let code-fill = state("mdpdf-code-fill", (c.p7,))
  let push-fill(f) = code-fill.update(a => a + (f,))
  let pop-fill() = code-fill.update(a => a.slice(0, -1))

  // True on the pages of a `:::landscape` / `:::portrait` run, whose sides are the
  // document's swapped. Page limits read it, so they follow the page they are on.
  let flipped = state("mdpdf-flipped", false)
  // True inside a `{.landscape}`/`{.portrait}` section: its orientation was chosen.
  let oriented = state("mdpdf-oriented", false)
  let page-h() = if flipped.get() { th.page.width } else { th.page.height }
  let text-w() = if flipped.get() { th.page.height - 2 * th.page.side } else { th.page.textWidth }
  let body-w() = if not flipped.get() { th.page.bodyWidth } else if th.type == "lesson" { text-w() - th.lesson.cue - th.lesson.gutter } else { text-w() }
  let page-body-now() = page-h() - th.page.top - th.page.side - 1pt
  // Keep a block whole: reserve its measured height so it moves to the next page
  // instead of splitting. `width`: auto measures at the body column; "text" at the
  // full text width.
  let keep-whole(above: 0pt, width: auto, it) = context {
    let w = if width == "text" { text-w() } else if width == auto { body-w() } else { width }
    let page-body = page-body-now()
    let h = measure(block(width: w, it)).height
    // A block taller than a page splits wherever it starts: moving it first would
    // only leave a gap, since it can't fit on the next page either.
    if h <= page-body { need(h, above: above) } else { v(above, weak: true) }
    it
  }

  // Layout tests compile with `--input mdpdf-debug=1` and query these positions.
  let debug = sys.inputs.at("mdpdf-debug", default: none) != none
  let mark(kind, id: none) = if debug {
    context [#metadata((kind: kind, id: id, page: here().page(), y: here().position().y / 1pt))<mdpdf-pos>]
  }

  // Row and cue-end markers let the running head see whether a cue runs on.
  let row-mark(id) = [#metadata((mdpdf: "row", id: id))]
  let cue-end(id) = [#metadata((mdpdf: "cue-end", id: id))]
  // The section name the running head shows, without the heading's footnotes.
  let run-mark(body) = [#metadata((mdpdf: "run", body: body))]

  // The section name, in the cue column, on a page that continues a section. It
  // stays off when a row starts at the top, or when the previous row's cue runs on
  // onto this page (that cue already fills the spot).
  let running-head(pw) = context {
    let pg = here().page()
    if not lesson or pg == 1 { return }
    let marks = query(metadata).filter(m => type(m.value) == dictionary and "mdpdf" in m.value)
    let rows = marks.filter(m => m.value.mdpdf == "row")
    if rows.any(m => m.location().page() == pg and m.location().position().y < th.page.top + L.runHeadZone) { return }
    let before = rows.filter(m => m.location().page() < pg)
    if before.len() == 0 { return }
    let last = before.last().value.id
    let ends = marks.filter(m => m.value.mdpdf == "cue-end" and m.value.id == last)
    if ends.len() > 0 and ends.first().location().page() >= pg { return }
    let prev = marks.filter(m => m.value.mdpdf == "run" and m.location().page() < pg)
    if prev.len() == 0 { return }
    let x = if cue-left { th.page.side } else { pw - th.page.side - L.cue }
    let dy = th.page.top + asc * (body.size - t.runHead.size)
    place(top + left, dx: x, dy: dy, box(width: L.cue, align(if cue-left { right } else { left }, style(t.runHead, prev.last().value.body))))
  }

  // Large light text across the page, under everything else.
  let watermark-layer(text-of) = if text-of != none {
    place(center + horizon, rotate(k.watermarkAngle, reflow: false,
      text(font: th.f.display, size: k.watermarkSize, fill: k.watermarkFill, tracking: 0.04em, text-of)))
  }

  // The page number a reader sees: a cover takes no number.
  let folio-of(loc) = counter(page).at(loc).first() - if chrome.at("cover", default: false) { 1 } else { 0 }

  // Header, footer, logo and watermark for a page `pw` wide. A page in the other
  // orientation passes its own width, so its footer spans that page.
  let page-chrome(pw) = context {
    let locator = chrome.at("locator", default: none)
    let series = chrome.at("series", default: none)
    let author = chrome.at("author", default: none)
    let logo = chrome.at("logo", default: none)
    watermark-layer(chrome.at("watermark", default: none))
    if locator != none {
      place(top + left, dx: th.page.side, dy: th.page.headerTop, style(t.header, locator))
    }
    // The logo sits top right, centred on the header line.
    if logo != none {
      let dy = th.page.headerTop + t.header.size * 0.6 - k.logoHeight / 2
      place(top + right, dx: -th.page.side, dy: dy, image(if type(logo) == str { b64-decode(logo) } else { logo }, format: chrome.logo-format, height: k.logoHeight))
    }
    let n = folio-of(here())
    place(bottom + left, dx: th.page.side, dy: -th.page.footerBottom, box(width: pw - 2 * th.page.side, {
      if series != none { style(t.footerSeries, series) }
      h(1fr)
      if author != none { style(t.footerAuthor, author); h(th.page.footerGap) }
      style(t.folio, pad3(n))
    }))
    running-head(pw)
  }

  let mdpdf(doc) = {
    set page(
      width: th.page.width,
      height: th.page.height,
      fill: c.paper,
      margin: (top: th.page.top, bottom: th.page.side, x: th.page.side),
      background: page-chrome(th.page.width),
    )
    set text(
      font: th.f.text,
      size: body.size,
      fill: c.k0,
      lang: th.lang,
      hyphenate: false,
      top-edge: "ascender",
      bottom-edge: "descender",
      number-type: "lining",
    )
    set par(leading: lead(body), spacing: gap(s.paragraph), justify: false, linebreaks: "optimized")
    set block(spacing: gap(s.paragraph))
    set strong(delta: th.strongWeight - 400)
    show emph: it => if th.emphasisWeight != none { text(weight: th.emphasisWeight, it.body) } else { text(style: "italic", it.body) }
    show regex("[\u{0900}-\u{097F}]+"): set text(size: th.devanagariScale)
    set math.equation(numbering: n => style(t.eqNumber, [(#n)]), number-align: right + horizon)
    show math.equation.where(block: true): set text(size: t.mathDisplay.size)
    show math.equation.where(block: false): set text(size: k.inlineMathScale)
    set footnote(numbering: "1")
    set footnote.entry(
      separator: line(length: k.footnoteRuleWidth, stroke: k.footnoteRule + c.p21),
      clearance: k.footnoteClearance,
      gap: gap(k.footnoteApart, a: t.footnote, b: t.footnote),
      indent: 0pt,
    )
    // The number column grows for two- and three-digit notes.
    show footnote.entry: it => context {
      let n = str(counter(footnote).at(it.note.location()).first())
      let w = calc.max(k.footnoteNumberColumn, measure(style(t.footnote, n)).width + k.footnoteNumberGap)
      // A grid, not a hanging paragraph: a footnote may hold lists and code.
      set par(leading: lead(t.footnote), spacing: gap(0pt, a: t.footnote, b: t.footnote))
      style(t.footnote, grid(columns: (w, 1fr), n, it.note.body))
    }

    // Headings: default layout sets them in the column; lesson sets them in the cue.
    show heading: it => {
      let r = (t.h2, t.h2, t.h2, t.h3, t.h4, t.h5, t.h6).at(calc.min(it.level, 6))
      if lesson and it.level <= 3 {
        let r = if it.level == 2 { t.h2Cue } else { t.h3 }
        return on-body-line(r, style(r, it.body))
      }
      let sp = (s.h2, s.h2, s.h2, s.h3, s.h4, s.h5, s.h6).at(calc.min(it.level, 6))
      block(above: 0pt, below: gap(sp.at(1), a: r), sticky: true, para(r, it.body))
    }
    doc
  }

  let title-block(title, subtitle: none, date: none) = {
    let last = if date != none { t.date } else if subtitle != none { t.subtitle } else { t.title }
    block(below: gap(s.paragraph, a: last), width: 100%, vstack(
      para(t.title, title),
      if subtitle != none { (gap(s.subtitleAbove, a: t.title, b: t.subtitle), para(t.subtitle, subtitle)) },
      if date != none { (gap(s.dateAbove, a: if subtitle != none { t.subtitle } else { t.title }, b: t.date), para(t.date, date)) },
    ))
  }

  // `rule`: a `---` written just before the heading. It travels with the heading
  // and is dropped when the heading starts a page, where it would separate nothing.
  let sec-heading(level, num: none, keep: true, rule: false, toc: auto, it) = {
    let r = (t.h2, t.h2, t.h2, t.h3, t.h4, t.h5, t.h6).at(calc.min(level, 6))
    let sp = (s.h2, s.h2, s.h2, s.h3, s.h4, s.h5, s.h6).at(calc.min(level, 6))
    let above = gap(sp.at(0), b: r)
    if rule {
      let after = calc.max(gap(s.hrAround), above)
      if keep { need(k.keepWithNext + s.hrStroke + after, above: gap(s.hrAround)) } else { v(gap(s.hrAround), weak: true) }
      // The check reads only this point's own position, which the rule can't move.
      context if here().position().y > th.page.top + 1pt {
        block(above: 0pt, below: 0pt, width: 100%, align(center, line(length: s.hrWidth, stroke: s.hrStroke + c.k4)))
        v(after)
      }
    } else if keep { need(k.keepWithNext, above: above) } else { v(above, weak: true) }
    mark("heading")
    let b = if num == none {
      it
    } else if level == 2 {
      style(t.h2Numeral, num) + h(s.h2NumeralGap) + it
    } else {
      ibox(s.numeralColumn, style(t.h3Numeral, num)) + it
    }
    // A heading inside a callout, list or embed stays out of the contents.
    // `toc`: the heading without footnotes or link notes, for the contents list.
    heading(level: level, outlined: keep, supplement: toc, b)
  }

  // Content under a numbered `### 4. Step` hangs at the numeral column.
  let step-body(it) = block(inset: (left: s.numeralColumn), breakable: true, above: 0pt, below: 0pt, width: 100%, it)

  // A list numeral, scaled to the text beside it (smaller in a footnote or cue).
  let marker(r, it) = context {
    let f = text.size / body.size
    let r = (..r, size: r.size * f, leading: r.leading * f)
    on-body-line(r, style(r, it), size: text.size)
  }
  // A word wider than `w` breaks after its separators; a part between them that is
  // still too wide breaks anywhere. Typst alone would run it out of a narrow cue.
  let break-long(w, it) = {
    show regex("\\S{12,}"): m => context if measure(m).width <= w { m } else {
      let parts = m.text.replace(regex("[_./:-]"), x => x.text + "\u{200B}").split("\u{200B}")
      parts.map(p => if measure(p).width > w { p.clusters().join("\u{200B}") } else { p }).join("\u{200B}")
    }
    it
  }

  // `items` are (marker, text) pairs. A left cue is set flush right: there the list
  // is only as wide as its longest line, so it reaches the edge without leaving its
  // markers behind on the other side of the column.
  let list-block(column, items, apart, cue: false) = block(above: gap(s.listAbove), below: gap(s.paragraph), if cue and cue-left {
    set align(left)
    break-long(L.cue - column, grid(columns: (column, auto), row-gutter: gap(apart), ..items.flatten()))
  } else {
    stack(spacing: gap(apart), ..items.map(it => grid(columns: (column, 1fr), ..it)))
  })

  let bullet-list(depth: 0, cue: false, items) = list-block(s.bulletColumn, cue: cue, items.map(it => (
    text(fill: if depth == 0 { c.k3 } else { c.k4 }, top-edge: asc * 1em, th.glyphs.bullet),
    it,
  )), s.listItem)

  let num-list(depth: 0, start: 1, cue: false, items) = list-block(s.numeralColumn, cue: cue, items.enumerate().map(((i, it)) => (
    marker(t.listNumeral, if depth == 0 { str(start + i) } else { numbering("a", start + i) }),
    it,
  )), s.listItem)

  let task-list(depth: 0, cue: false, items) = list-block(k.taskBox + k.taskGap, cue: cue, items.map(it => {
    let sq = if it.done == true {
      let p = k.taskTickPath.map(((x, y)) => (x * k.taskBox, y * k.taskBox))
      box(width: k.taskBox, height: k.taskBox, fill: c.k0, place(curve(
        stroke: (paint: c.paper, thickness: k.taskTick, cap: "butt", join: "miter"),
        curve.move(p.at(0)),
        ..p.slice(1).map(curve.line),
      )))
    } else if it.done == false {
      box(width: k.taskBox, height: k.taskBox, stroke: k.taskStroke + c.k0)
    }
    // A plain item in a task list keeps its bullet.
    let mark = if it.done == none {
      text(fill: if depth == 0 { c.k3 } else { c.k4 }, top-edge: asc * body.size, th.glyphs.bullet)
    } else {
      text(top-edge: asc * body.size, box(baseline: k.taskLift * k.taskBox - desc * body.size + k.taskDrop, sq))
    }
    (mark, if it.done == true { text(fill: c.k3, it.body) } else { it.body })
  }), k.taskApart)

  // Captions, cues, answers and the summary set inline code without a background.
  let icode(src) = context {
    let f = code-fill.get().last()
    let t = text(font: th.f.mono, size: k.inlineCodeScale, src)
    if f == none { t } else { highlight(fill: f, extent: k.inlineCodePadX, top-edge: "ascender", bottom-edge: "descender", t) }
  }
  let imath(src) = mi(src)
  let marked(it) = highlight(fill: c.p11, extent: k.markPadX, top-edge: "ascender", bottom-edge: "descender", it)
  let struck(it) = text(fill: c.k3, strike(it))
  let tag(name) = text(font: th.f.mono, size: k.inlineCodeScale, fill: c.accText, "#" + name)
  // Typst stops the build on a URL past 8000 bytes; such a one prints without its link.
  let web(url, it) = if url == none or url.len() > 8000 { it } else { link(url, it) }
  let url-text(url, it) = web(url, text(font: th.f.mono, size: k.inlineCodeScale, it))
  let link-note(url, it) = {
    web(url, underline(stroke: k.linkUnderline + c.k4, offset: k.linkOffset, evade: true, it))
    footnote(text(font: th.f.mono, size: k.footnoteUrlSize, url.replace(regex("^(https?://|mailto:)"), "").replace(regex("/$"), "")))
  }
  // The first reference to a footnote carries a label; later ones point back at it.
  let note(key, it) = [#footnote(it)#label(key)]
  let note-again(key) = footnote(label(key))
  // `[@id]` resolves to the text the target carries: "Fig. 2" or "(3)". A missing id
  // prints as written.
  // An equation's number comes from Typst's own equation counter at the target, so a
  // reference always matches the printed label, whatever order the layout places them in.
  let ref-target(id, kind, n) = [#metadata((mdpdf: "ref", kind: kind, text: [#th.labels.figure #n]))#label(id)]
  let xref(id) = context {
    let q = query(label(id)).filter(e => e.func() == metadata)
    if q.len() == 0 { return "[@" + id + "]" }
    let m = q.first()
    if m.value.kind == "eq" { [(#(counter(math.equation).at(m.location()).first() + 1))] } else { m.value.text }
  }
  // Content in the other orientation gets its own pages; the next page returns.
  let orient(name, it) = {
    let flip = name != th.orientation
    page(flipped: flip, background: page-chrome(if flip { th.page.height } else { th.page.width }), {
      flipped.update(flip)
      oriented.update(true)
      it
      oriented.update(false)
      flipped.update(false)
    })
  }
  let kbd(it) = box(stroke: k.kbdStroke + c.k4, radius: k.kbdRadius, inset: (x: 0.3em), outset: (y: 0.2em),
    text(font: th.f.mono, size: k.inlineCodeScale, it))
  let uline(it) = underline(stroke: k.linkUnderline + c.k4, offset: k.linkOffset, evade: true, it)
  // A heading's place, for links inside the note. The heading may not print (a folded
  // callout hides it); a link to it is then its text.
  let anchor(id) = [#metadata(none)#label(id)]
  let jump(id, under: false, it) = context if query(label(id)).len() == 1 {
    link(label(id), if under { uline(it) } else { it })
  } else { it }

  // Contents: the ## headings and, indented, the ### under them, with page numbers.
  let toc() = block(below: k.tocBelow, width: 100%, {
    para(t.label, style(t.label, th.labels.contents))
    v(gap(s.paragraph, a: t.label))
    show outline.entry: it => {
      let loc = it.element.location()
      let n = folio-of(loc)
      block(above: gap(s.listItem), below: 0pt, grid(
        columns: (1fr, auto), column-gutter: k.tocIndent,
        pad(left: (it.element.level - 2) * k.tocIndent, link(loc, if it.element.supplement in (auto, none) { it.element.body } else { it.element.supplement })),
        link(loc, style(t.folio, pad3(n))),
      ))
    }
    outline(title: none, target: heading.where(level: 2).or(heading.where(level: 3)))
  })

  // A cover: the title block a little above the middle of its own page, no header or
  // footer. Page numbers start again at 1 on the page after it.
  let cover-page(title, subtitle: none, date: none, author: none, watermark: none) = {
    page(background: watermark-layer(watermark), {
      v(1fr * k.coverTitleAt / (1 - k.coverTitleAt))
      title-block(title, subtitle: subtitle, date: date)
      if author != none { style(t.footerAuthor, author) }
      v(1fr)
    })
  }

  // A label or a line ending in a colon stays on the page with the block it introduces.
  let lead-in(it) = block(sticky: true, breakable: false, { mark("lead-in"); it })
  // Between two footnote markers, so 1 and 2 don't read as 12.
  let note-sep() = super(",")
  let inline-image(data, format: auto) = box(height: k.inlineImageHeight, image(data, format: format))
  let missing-ref(target) = text(fill: c.k3, size: t.caption.size, th.glyphs.missing + target)
  let file-ref(name) = text(fill: c.k3, size: t.caption.size, name)

  let callout(look, label, title: none, folded: false, depth: 0, it) = {
    let lk = th.looks.at(look)
    let fill = if depth == 0 { lk.fill } else { lk.nestedFill }
    let rule = lk.rule
    let lab = lk.label
    let ink = lk.ink
    // Inline code steps one tone off the callout's own fill; `none` sets it plain.
    let inner = if lk.code == none { none } else if lk.code == fill { c.p21 } else { lk.code }
    let r = (..t.callout, fill: ink)
    let rt = (..t.calloutTitle, fill: ink)
    let label-text = style((..t.label, fill: lab), label)
    let ins = k.calloutInset
    let b = block(
      width: 100%,
      fill: fill,
      stroke: (left: k.calloutRule + rule),
      inset: (top: ins.at(0), right: ins.at(1), bottom: ins.at(2), left: ins.at(3)),
      above: 0pt,
      below: gap(s.block, a: r),
      {
        set text(fill: ink, size: r.size)
        set par(leading: lead(r), spacing: gap(s.paragraph, a: r, b: r))
        set block(spacing: gap(s.paragraph, a: r, b: r))
        push-fill(inner)
        if folded {
          para(r, label-text + h(k.calloutFoldGap) + style(rt, if title != none { title } else { label }))
        } else if title != none {
          vstack(para(t.label, label-text), (gap(k.calloutLabelGap, a: t.label, b: rt), para(rt, title)), (gap(k.calloutTitleGap, a: rt, b: r), it))
        } else {
          vstack(para(t.label, label-text), (gap(k.calloutLabelGap, a: t.label, b: r), it))
        }
        pop-fill()
      },
    )
    keep-whole(above: gap(s.block, b: r), b)
  }

  let code-block(id, src, lang: none, label: none, title: none, cont: ()) = context {
    let n = src.split("\n").len()
    let ins = k.codePanelInset
    let panel-fill = code-fill.get().last()
    if panel-fill == none { panel-fill = c.p7 }
    let strip(more) = if title != none or label != none or more != none {
      block(width: 100%, fill: if panel-fill == c.p7 { c.p11 } else { c.p21 }, inset: (x: k.codeStripInset.at(1), y: k.codeStripInset.at(0)), above: 0pt, below: 0pt, {
        set par(leading: 0pt)
        if title != none { style(t.codeTitle, title) }
        if more != none { style((..t.codeTitle, font: "text", fill: c.k3), more) }
        h(1fr)
        if label != none { style(t.codeLang, label) }
      })
    }
    let panel = block(width: 100%, fill: panel-fill, inset: (x: ins.at(1), y: ins.at(0)), above: 0pt, below: 0pt, {
      set par(leading: lead(t.code), justify: false)
      set text(top-edge: "ascender", bottom-edge: "descender")
      show raw: set text(font: th.f.mono, size: t.code.size)
      show raw.line: it => {
        let m = cont.find(p => p.at(0) == it.number)
        if m != none {
          box(width: 0pt, place(bottom + left, dx: m.at(1) * th.f.monoAdvance * t.code.size, text(font: th.f.text, fill: c.k4, bottom-edge: "baseline", th.glyphs.continuation)))
        }
        it
      }
      raw(src, lang: lang, block: true, theme: "code.tmTheme")
    })
    let key = "mdpdf-code-" + str(id)
    if n < k.codeWholeBelow {
      block(breakable: false, above: gap(s.block), below: gap(s.block), strip(none) + panel)
    } else {
      block(above: gap(s.block), below: gap(s.block), {
        [#metadata(key)]
        table(
          columns: 1fr,
          inset: 0pt,
          stroke: none,
          table.header(context {
            let start = locate(metadata.where(value: key)).page()
            strip(if here().page() > start { if title != none { " · " + th.labels.continued } else { th.labels.continued } })
          }),
          panel,
        )
      })
    }
  }

  // A table too wide or too tall to read, as one card per row: a bold line naming
  // the row (its first cell, and the second too when the first is a short number),
  // then each remaining header beside its cell. Empty cells are left out.
  let table-cards(rows, width) = {
    set text(size: t.tableText.size)
    set par(leading: lead(t.tableText), spacing: gap(k.tableParagraphGap, a: t.tableText, b: t.tableText))
    let header = rows.at(0)
    let filled(c) = measure(c).width > 0pt
    let field-w = calc.min(width * 0.3, calc.max(..header.map(h => measure(strong(h)).width)) + k.tableColumnGap)
    for row in rows.slice(1) {
      let n = if row.len() > 2 and measure(row.at(0)).width < 2.5 * t.tableText.size { 2 } else { 1 }
      block(above: gap(s.block, b: t.tableText), below: gap(k.calloutLabelGap), sticky: true, breakable: false,
        strong(row.slice(0, n).filter(filled).join([ · ])))
      let pairs = header.slice(n).zip(row.slice(n)).filter(((h, cell)) => filled(cell))
      table(
        columns: (field-w, 1fr),
        inset: (x, y) => (top: k.tableCellY + hl(t.tableText), bottom: k.tableCellY + hl(t.tableText), left: 0pt, right: if x == 0 { k.tableColumnGap } else { 0pt }),
        stroke: (x, y) => (top: if y == 0 { k.tableHeadRule + c.k0 } else { none }, bottom: k.tableRowRule + c.p21),
        ..pairs.map(((h, cell)) => (strong(h), cell)).flatten(),
      )
    }
  }

  // Sizes a table for a width: its text size (`fit`), column widths, whether even
  // the floor size can't fit its longest words (`floored`), and which body rows
  // would be taller than `tableCardRow` of a page body `page-h` tall. Needs context.
  // Column widths follow a browser's auto table layout: each column gets at least
  // its longest word (min) and grows toward its one-line width (max). `mins` and
  // `maxs` are in pt at normal size; narrow tables scale them down.
  let table-plan(aligns, mins, maxs, rows, words, lines, width, page-h) = {
    let n = aligns.len()
    let narrow = n >= k.tableNarrowFrom
    let r = if narrow { (..t.tableText, size: k.tableNarrowSize) } else { t.tableText }
    let scale = r.size / t.tableText.size
    let room = width - (n - 1) * k.tableColumnGap
    // Each column's minimum is its longest word, measured in the face it prints in
    // (a bold body word is measured bold); without words, the generator's estimate.
    let mono-size = r.size * (t.tableData.size / t.tableText.size)
    let word-width((kind, w)) = measure(
      if kind == "l" { style(t.label, w) }
      else if kind == "m" { text(font: th.f.mono, size: mono-size, w) }
      else { text(size: r.size, weight: th.strongWeight, w) }
    ).width
    let mins = if words == none { mins.map(m => m * scale * 1pt) } else {
      words.zip(mins).map(((ws, m)) => if ws.len() == 0 { m * scale * 1pt } else { calc.max(..ws.map(word-width)) + 0.5pt })
    }
    // The longest words may take at most `tableShrinkTo` of the width; past that the
    // text shrinks, down to a floor, so the rest is left for the columns with the
    // most text. Without it, a table that barely fits sets every column at its
    // longest word.
    let need-lo = mins.sum()
    let fit = if need-lo > room * k.tableShrinkTo { calc.max(room * k.tableShrinkTo / need-lo, k.tableFloorSize / r.size) } else { 1 }
    let floored = need-lo * fit > room + 0.1pt
    let r = (..r, size: r.size * fit)
    let lo = mins.map(m => m * fit)
    // Each column's one-line width is its longest body cell, measured like the
    // words; spare room goes to columns in proportion to how far they are from it.
    let hi0 = if lines == none { maxs.map(m => m * scale * 1pt) } else {
      lines.zip(maxs).map(((ls, m)) => if ls.len() == 0 { m * scale * 1pt } else { calc.max(..ls.map(word-width)) + 0.5pt })
    }
    let hi = hi0.zip(lo).map(((h, l)) => calc.max(h * fit, l))
    let sum-lo = lo.sum()
    let sum-hi = hi.sum()
    let widths = if sum-hi == 0pt {
      // Every cell is empty: share the room equally.
      hi.map(_ => room / n)
    } else if sum-hi <= room {
      hi.map(h => h + (room - sum-hi) * (h / sum-hi))
    } else if sum-lo >= room {
      lo.map(l => l * (room / sum-lo))
    } else {
      lo.zip(hi).map(((l, h)) => l + (room - sum-lo) * ((h - l) / (sum-hi - sum-lo)))
    }
    let row-h(row) = calc.max(..row.enumerate().map(((x, cell)) => if x < widths.len() {
      measure(block(width: widths.at(x), { set text(size: r.size); set par(leading: lead(r), linebreaks: "simple"); cell })).height
    } else { 0pt }))
    let body = rows.slice(1)
    let tall = if floored { body.map(_ => true) } else { body.map(row => row-h(row) > k.tableCardRow * page-h) }
    (n: n, r: r, lab: (..t.label, size: t.label.size * fit), floored: floored, widths: widths, tall: tall)
  }

  // A table in the current page's width. A table whose columns can't fit even at
  // the floor prints as one card per row; otherwise a row taller than
  // `tableCardRow` of the page prints as a card on its own, and the table resumes
  // after it with its header.
  // `notes`: footnotes first cited in the header, defined here once and hidden;
  // the header, repeated on each page and in each card, only refers to them.
  let table-here(aligns, mins, maxs, rows, words, lines, notes) = {
    let al = aligns.map(a => (left: left, right: right, center: center).at(a))
    // A short table moves whole rather than leave a row or two on another page.
    let whole = rows.len() - 1 < k.tableWholeBelow
    let r0 = if aligns.len() >= k.tableNarrowFrom { (..t.tableText, size: k.tableNarrowSize) } else { t.tableText }
    let b = block(above: if whole { 0pt } else { gap(s.block, b: r0) }, below: gap(s.block, a: r0), width: 100%, layout(sz => {
      let p = table-plan(aligns, mins, maxs, rows, words, lines, sz.width, page-body-now())
      let (n, r, lab, widths) = (p.n, p.r, p.lab, p.widths)
      // Greedy breaking: in a narrow cell, optimized breaking may accept an overfull line.
      set par(leading: lead(r), spacing: gap(k.tableParagraphGap, a: r, b: r), linebreaks: "simple")
      set text(size: r.size, number-width: "tabular", hyphenate: p.floored)
      let tbl(rs) = table(
        columns: widths.enumerate().map(((i, w)) => w + if i < n - 1 { k.tableColumnGap } else { 0pt }),
        align: (x, y) => al.at(x) + top,
        inset: (x, y) => (
          top: if y == 0 { 0pt } else { k.tableCellY + hl(r) },
          bottom: k.tableCellY + hl(r),
          left: 0pt,
          right: if x < n - 1 { k.tableColumnGap } else { 0pt },
        ),
        stroke: (x, y) => (bottom: if y == 0 { k.tableHeadRule + c.k0 } else { k.tableRowRule + c.p21 }),
        table.header(..rows.at(0).map(h => style(lab, h))),
        ..rs.slice(1).flatten(),
      )
      // Runs of consecutive rows: (true, rows) for cards, (false, rows) for table rows.
      let runs = ()
      for (i, row) in rows.slice(1).enumerate() {
        if runs.len() > 0 and runs.last().at(0) == p.tall.at(i) { runs.last().at(1).push(row) } else { runs.push((p.tall.at(i), (row,))) }
      }
      // A table with only a header still prints its header.
      if runs.len() == 0 { runs.push((false, ())) }
      if notes != none { place(hide(notes)) }
      mark("table")
      for (i, (cards, rs)) in runs.enumerate() {
        if cards {
          table-cards((rows.at(0),) + rs, sz.width)
        } else {
          // A long table starts only where its header and first rows fit, so it never
          // leaves the header and a single row at the foot of a page.
          let part = (rows.at(0),) + rs
          // Rows that couldn't fit on any page anyway reserve nothing: moving them would
          // only leave a gap.
          let keep-h = measure(tbl(part.slice(0, calc.min(part.len(), k.tableKeepRows + 1)))).height
          if not whole and keep-h <= page-body-now() { need(keep-h, above: if i > 0 { gap(s.block, b: r) } else { 0pt }) }
          tbl(part)
        }
      }
      mark("table-end")
    }))
    if whole { keep-whole(above: gap(s.block, b: r0), b) } else { b }
  }

  // Landscape first: a table that can't be read in portrait, but can on a landscape
  // page, gets a landscape page of its own, with `pre` (the heading and intro line
  // just before it) moved there too. Only a table that fits neither way prints as
  // cards. `can-flip` is false inside containers and lessons, where no page can start.
  let md-table(aligns, mins, maxs, rows, words: none, lines: none, can-flip: false, pre: none, notes: none) = {
    let here = { if pre != none { pre }; table-here(aligns, mins, maxs, rows, words, lines, notes) }
    if not can-flip or th.orientation != "portrait" { return here }
    context {
      let readable(p) = not p.floored and not p.tall.any(x => x)
      if flipped.get() or oriented.get() or readable(table-plan(aligns, mins, maxs, rows, words, lines, body-w(), page-body-now())) {
        here
      } else {
        let land-w = th.page.height - 2 * th.page.side
        let land-h = th.page.width - th.page.top - th.page.side - 1pt
        if readable(table-plan(aligns, mins, maxs, rows, words, lines, land-w, land-h)) {
          page(flipped: true, background: page-chrome(th.page.height), {
            flipped.update(true)
            here
            flipped.update(false)
          })
        } else { here }
      }
    }
  }

  // Relative to the table's text, so it shrinks with a table that is set smaller.
  let cell-data(it) = text(font: th.f.mono, size: t.tableData.size / t.tableText.size * 1em, it)

  let caption(n, it) = block(above: gap(s.captionAbove, b: t.caption), below: 0pt, par(
    hanging-indent: k.figureLabelColumn,
    leading: lead(t.caption),
    ibox(k.figureLabelColumn, style(t.figLabel, [#th.labels.figure #n])) + push-fill(none) + style(t.caption, if it != none { it } else { [] }) + pop-fill(),
  ))
  let figure-block(n, cap, img) = block(above: gap(s.figureAbove), below: gap(s.block), breakable: false, width: 100%, {
    img
    caption(n, cap)
  })
  // Width from `|n` px (capped at the column) or the column; never taller than the
  // page can hold with its caption.
  let max-figure-height() = page-h() - th.page.top - th.page.side - k.captionLinesReserved * t.caption.leading - s.figureAbove
  let figure-image(n, data, format: auto, width-px: none, caption: none) = figure-block(n, caption, layout(sz => {
    let image = image.with(format: format)
    // Raster images arrive with their pixel width (96 px per inch, capped at the
    // column); only SVG comes without one and is measured, also at 96 dpi.
    let w = if width-px == none { calc.min(measure(image(data)).width, sz.width) } else { calc.min(width-px / k.pxPerInch * 1in, sz.width) }
    let h = measure(image(data, width: w)).height
    let mh = max-figure-height()
    if h > mh { image(data, height: mh) } else { image(data, width: w) }
  }))
  // Mermaid diagrams: SVG text, or (for scripts Typst's SVG text can't shape) a
  // one-page PDF that Chrome drew, as base64.
  let figure-diagram(n, data, caption: none, format: "svg") = figure-block(n, caption, layout(sz => {
    let b = if format == "pdf" { b64-decode(data) } else { bytes(data) }
    let w = measure(image(b, format: format)).width
    // Whole points: a fractional size makes Typst's PNG export drop a pixel row.
    let w2 = calc.floor(calc.min(w, sz.width) / 1pt) * 1pt
    let h = measure(image(b, format: format, width: w2)).height
    let mh = max-figure-height()
    if h > mh { image(b, format: format, height: calc.floor(mh / 1pt) * 1pt) } else { image(b, format: format, width: w2) }
  }))

  let display-math(src) = block(above: gap(s.block), below: gap(s.block), width: 100%, mimath(src, block: true))

  let quote-block(it) = block(
    stroke: (left: k.quoteRule + c.k4),
    inset: (left: k.quoteInset),
    above: gap(s.block),
    below: gap(s.block),
    text(fill: c.k1, it),
  )

  // A rule that lands at the top of a page separates nothing, so it is drawn
  // invisible there. Same size either way, so the check can't move the layout.
  let hrule() = block(above: gap(s.hrAround), below: gap(s.hrAround), width: 100%, context {
    let r = align(center, line(length: s.hrWidth, stroke: s.hrStroke + c.k4))
    if here().position().y < th.page.top + s.hrAround { hide(r) } else { r }
  })

  let note-embed(label, it) = block(
    stroke: (left: k.embedRule + c.p21),
    inset: (left: k.embedInset),
    above: gap(s.block),
    below: gap(s.block),
    width: 100%,
    vstack(para(t.label, style((..t.label, fill: c.k3), label)), (gap(k.embedLabelGap, a: t.label), it)),
  )

  // A sign-off: closing lines in body text, the name below in the serif italic.
  let signature(closing, name) = block(above: gap(s.signatureAbove), below: 0pt, breakable: false, vstack(
    if closing.len() > 0 { para(body, closing.join(linebreak())) },
    (if closing.len() > 0 { gap(s.signatureGap, a: body, b: t.signature) } else { 0pt }, para(t.signature, name)),
  ))

  // A `:::margin` note outside the lesson layout: set as a quiet aside.
  let margin-note(it) = block(above: gap(s.block, b: t.cue), below: gap(s.block, a: t.cue), para(t.cue, it))

  // Cue lines break first-fit, as the design's browser mock does. Typst's default
  // evens out a whole paragraph instead, which in a 40 mm column pulls words onto
  // later lines and leaves the cue looking unlike the design.
  let cue-cell(it) = align(if cue-left { right } else { left }, { set par(linebreaks: "simple"); break-long(L.cue, it) })
  let row-grid(cue, main) = block(above: 0pt, below: 0pt, width: 100%, grid(
    columns: if cue-left { (L.cue, 1fr) } else { (1fr, L.cue) },
    column-gutter: L.gutter,
    ..if cue-left { (cue, main) } else { (main, cue) },
  ))
  let cue-note(it) = {
    set par(leading: lead(t.cue), spacing: gap(s.paragraph, a: t.cue, b: t.cue))
    show strong: it => text(weight: t.cueTerm.weight, fill: t.cueTerm.fill, it.body) + linebreak()
    push-fill(none)
    style(t.cue, it)
    pop-fill()
  }

  // The row reserves its whole cue (capped at a page), so a cue never splits away
  // from the text it sits beside.
  let lesson-row(id: 0, section: none, section-num: none, run: none, section-toc: auto, head-toc: auto, level: 2, num: none, head: none, cues: (), rule: false, it) = {
    let cue = cue-cell({
      if section != none {
        if section-num != none { block(above: 0pt, below: s.numeralBelow, css-line(t.numeral, style(t.numeral, section-num))) }
        heading(level: 2, supplement: section-toc, section)
        v(L.cueGap)
      }
      if num != none and level == 2 {
        block(above: 0pt, below: s.numeralBelow, css-line(t.numeral, style(t.numeral, num)))
      }
      if head != none {
        let h = if num != none and level == 3 { style(t.h3Numeral, num) + h(s.h3NumeralGap) + head } else { head }
        heading(level: level, supplement: head-toc, h)
      }
      if cues.len() > 0 {
        if head != none or num != none { v(L.cueGap) }
        stack(spacing: L.cueStack, ..cues.map(cue-note))
      }
      cue-end(id)
      mark("cue-end", id: id)
    })
    context {
      let h = calc.min(calc.max(measure(block(width: L.cue, cue)).height, k.keepWithNext), page-body-now())
      if rule {
        need(h + L.sectionBelow, above: L.sectionAbove)
        row-mark(id)
        if run != none { run-mark(run) }
        mark("row", id: id)
        block(above: 0pt, below: 0pt, line(length: 100%, stroke: L.hairline + c.p21))
        v(L.sectionBelow)
      } else {
        need(h, above: if level == 3 { s.rowGapH3 } else { s.rowGap })
        row-mark(id)
        if run != none { run-mark(run) }
        mark("row", id: id)
      }
    }
    row-grid(cue, it)
  }

  // A question row stays whole: the answer belongs beside its question.
  let lesson-qa(id: 0, n, label, answer, question) = {
    let ans = cue-cell({
      on-body-line(t.label, style((..t.label, fill: c.accText), label))
      v(gap(s.qaAnswerGap, a: t.label, b: t.answer), weak: true)
      set par(leading: lead(t.answer))
      push-fill(none)
      style(t.answer, answer)
      pop-fill()
      cue-end(id)
      mark("cue-end", id: id)
    })
    let q = grid(columns: (s.numeralColumn, 1fr), marker(t.listNumeral, n), question)
    let b = {
      row-mark(id)
      mark("row", id: id)
      row-grid(ans, q)
    }
    keep-whole(above: s.rowGap, width: "text", b)
  }

  let summary-row(label, it) = {
    let r = t.summaryText
    let b = block(
      fill: c.cont,
      stroke: (top: L.summaryRule + c.acc),
      outset: (x: L.summaryOutset),
      inset: (top: L.summaryInsetTop, bottom: L.summaryInsetBottom, x: 0pt),
      above: 0pt,
      below: 0pt,
      width: 100%,
      {
        set text(fill: r.fill)
        push-fill(none)
        let lab = cue-cell(on-body-line(r, style((..t.label, fill: c.accText), label)))
        let txt = {
          set par(leading: lead(r), spacing: gap(s.paragraph, a: r, b: r))
          set block(spacing: gap(s.paragraph, a: r, b: r))
          style(r, it)
        }
        if lesson { row-grid(lab, txt) } else { txt }
        pop-fill()
      },
    )
    keep-whole(above: L.summaryAbove, width: "text", b)
  }

  (
    mdpdf: mdpdf,
    title-block: title-block,
    sec-heading: sec-heading,
    step-body: step-body,
    bullet-list: bullet-list,
    num-list: num-list,
    task-list: task-list,
    icode: icode,
    imath: imath,
    marked: marked,
    struck: struck,
    tag: tag,
    url-text: url-text,
    anchor: anchor,
    jump: jump,
    link-note: link-note,
    note: note,
    inline-image: inline-image,
    missing-ref: missing-ref,
    file-ref: file-ref,
    callout: callout,
    code-block: code-block,
    md-table: md-table,
    cell-data: cell-data,
    figure-image: figure-image,
    figure-diagram: figure-diagram,
    display-math: display-math,
    quote-block: quote-block,
    hrule: hrule,
    note-embed: note-embed,
    margin-note: margin-note,
    signature: signature,
    lesson-row: lesson-row,
    lesson-qa: lesson-qa,
    summary-row: summary-row,
    note-again: note-again,
    note-sep: note-sep,
    lead-in: lead-in,
    ref-target: ref-target,
    xref: xref,
    orient: orient,
    kbd: kbd,
    uline: uline,
    toc: toc,
    cover-page: cover-page,
  )
}
