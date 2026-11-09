#set page(width: 210mm, height: 297mm, margin: 15mm)
#let row(fam, w, s, txt: "The quick brown fox 0123 {}[]") = text(font: fam, weight: w, style: s, size: 11pt)[#fam #w #s: #txt \ ]
#for (w, s) in ((300, "normal"), (400, "normal"), (500, "normal"), (600, "normal"), (400, "italic"), (500, "italic")) { row("Google Sans Flex", w, s) }
#text(font: "Google Sans Flex Display", size: 24pt)[Google Sans Flex Display 400] \
#for (w, s) in ((400, "normal"), (500, "normal"), (400, "italic")) { row("Google Sans Code", w, s) }
#for (w, s) in ((400, "normal"), (500, "normal"), (600, "normal"), (400, "italic")) { row("Atkinson Hyperlegible Next", w, s) }
#for (w, s) in ((400, "normal"), (500, "normal"), (400, "italic")) { row("Atkinson Hyperlegible Mono", w, s) }
#row("Instrument Serif", 400, "italic")
#row("Spectral", 300, "italic")
#for w in (400, 500, 600) { row("Noto Sans Devanagari", w, "normal", txt: "देवनागरी") }
#for w in (400, 500, 600) { row("Noto Sans Kannada", w, "normal", txt: "ಕನ್ನಡ") }
