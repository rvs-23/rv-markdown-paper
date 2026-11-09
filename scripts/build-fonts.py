#!/usr/bin/env python3
"""Build the bundled static font set for rv-md-paper.

Downloads sources from google/fonts into a cache outside the repo, pins every
variable axis with fontTools varLib.instancer, rewrites the name table by hand
(Typst selects by family + weight + style, and instancer's own renaming needs
STAT), and writes static TTFs plus OFL.txt to fonts/<family-slug>/, then
metrics.json and coverage.json.

Run: uv run --with fonttools python scripts/build-fonts.py
"""
import json
import shutil
import urllib.parse
import urllib.request
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "fonts"
CACHE = Path.home() / ".cache" / "rv-md-paper-fonts"
RAW = "https://raw.githubusercontent.com/google/fonts/main/ofl/"

WEIGHT_NAMES = {300: "Light", 400: "Regular", 500: "Medium", 600: "SemiBold", 700: "Bold"}

# (family, slug, folder, upright source, italic source, pins for text, [(wght, italic)], extra pins)
GSF = "GoogleSansFlex[ROND,opsz,slnt,wdth,wght].ttf"
FAMILIES = [
    dict(family="Google Sans Flex", slug="google-sans-flex", folder="googlesansflex",
         upright=GSF, italic=GSF, pins=dict(ROND=0, wdth=100, opsz=14),
         italic_pins=dict(slnt=-10), upright_pins=dict(slnt=0),
         styles=[(300, False), (400, False), (500, False), (600, False), (400, True), (500, True)],
         mono=False),
    # Chrome sets opsz from the font size; three fixed instances cover the design's
    # sizes: text (10.5 pt), headings (13–16 pt) and the 24 pt title.
    dict(family="Google Sans Flex Heading", slug="google-sans-flex-heading", folder="googlesansflex",
         upright=GSF, italic=GSF, pins=dict(ROND=0, wdth=100, opsz=19),
         italic_pins=dict(slnt=-10), upright_pins=dict(slnt=0),
         styles=[(400, False), (500, False)], mono=False),
    dict(family="Google Sans Flex Display", slug="google-sans-flex-display", folder="googlesansflex",
         upright=GSF, italic=GSF, pins=dict(ROND=0, wdth=100, opsz=32),
         italic_pins=dict(slnt=-10), upright_pins=dict(slnt=0),
         styles=[(400, False)], mono=False),
    dict(family="Google Sans Code", slug="google-sans-code", folder="googlesanscode",
         upright="GoogleSansCode[wght].ttf", italic="GoogleSansCode-Italic[wght].ttf",
         pins={}, italic_pins={}, upright_pins={},
         styles=[(400, False), (500, False), (400, True)], mono=True),
    dict(family="Atkinson Hyperlegible Next", slug="atkinson-hyperlegible-next",
         folder="atkinsonhyperlegiblenext",
         upright="AtkinsonHyperlegibleNext[wght].ttf", italic="AtkinsonHyperlegibleNext-Italic[wght].ttf",
         pins={}, italic_pins={}, upright_pins={},
         styles=[(400, False), (500, False), (600, False), (400, True)], mono=False),
    dict(family="Atkinson Hyperlegible Mono", slug="atkinson-hyperlegible-mono",
         folder="atkinsonhyperlegiblemono",
         upright="AtkinsonHyperlegibleMono[wght].ttf", italic="AtkinsonHyperlegibleMono-Italic[wght].ttf",
         pins={}, italic_pins={}, upright_pins={},
         styles=[(400, False), (500, False), (400, True)], mono=True),
    dict(family="Noto Sans Devanagari", slug="noto-sans-devanagari", folder="notosansdevanagari",
         upright="NotoSansDevanagari[wdth,wght].ttf", italic=None,
         pins=dict(wdth=100), italic_pins={}, upright_pins={},
         styles=[(400, False), (500, False), (600, False)], mono=False),
    dict(family="Noto Sans Kannada", slug="noto-sans-kannada", folder="notosanskannada",
         upright="NotoSansKannada[wdth,wght].ttf", italic=None,
         pins=dict(wdth=100), italic_pins={}, upright_pins={},
         styles=[(400, False), (500, False), (600, False)], mono=False),
]
# Static fonts copied as-is (already correctly named and weighted).
STATIC = [
    dict(family="Instrument Serif", slug="instrument-serif", folder="instrumentserif",
         files=["InstrumentSerif-Italic.ttf"]),
    dict(family="Spectral", slug="spectral", folder="spectral", files=["Spectral-LightItalic.ttf"]),
]


def fetch(folder, name):
    dest = CACHE / folder / name
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        url = RAW + folder + "/" + urllib.parse.quote(name)
        print("download", url)
        urllib.request.urlretrieve(url, dest)
    return dest


def set_names(font, family, wght, italic):
    style = WEIGHT_NAMES[wght] + (" Italic" if italic and wght != 400 else "")
    if italic and wght == 400:
        style = "Italic"
    ribbi = wght in (400, 700)
    id1 = family if ribbi else f"{family} {WEIGHT_NAMES[wght]}"
    id2 = ("Italic" if italic else "Regular")
    if wght == 700:
        id2 = "Bold Italic" if italic else "Bold"
    full = f"{family} {style}".replace(" Regular", "") if not (wght == 400 and not italic) else f"{family} Regular"
    ps = f"{family.replace(' ', '')}-{style.replace(' ', '')}"
    name = font["name"]
    for nid in (1, 2, 3, 4, 6, 16, 17, 21, 22, 25):
        name.removeNames(nameID=nid)
    for pid, eid, lid in ((3, 1, 0x409), (1, 0, 0)):
        name.setName(id1, 1, pid, eid, lid)
        name.setName(id2, 2, pid, eid, lid)
        name.setName(f"{ps};instance", 3, pid, eid, lid)
        name.setName(full, 4, pid, eid, lid)
        name.setName(ps, 6, pid, eid, lid)
        name.setName(family, 16, pid, eid, lid)
        name.setName(style, 17, pid, eid, lid)
    os2 = font["OS/2"]
    os2.usWeightClass = wght
    sel = os2.fsSelection & ~(1 | 32 | 64 | 512 )  # clear italic, bold, regular, WWS
    if italic:
        sel |= 1
    if wght == 700:
        sel |= 32
    if not italic and wght != 700:
        sel |= 64
    os2.fsSelection = sel
    mac = font["head"].macStyle & ~3
    if italic:
        mac |= 2
    if wght == 700:
        mac |= 1
    font["head"].macStyle = mac
    if italic and font["post"].italicAngle == 0:
        font["post"].italicAngle = -10.0
    if not italic:
        font["post"].italicAngle = 0.0


def build_variable(fam):
    for wght, italic in fam["styles"]:
        src = fetch(fam["folder"], fam["italic"] if italic else fam["upright"])
        font = TTFont(src)
        axes = {a.axisTag for a in font["fvar"].axes}
        limits = dict(fam["pins"])
        limits.update(fam["italic_pins"] if italic else fam["upright_pins"])
        limits["wght"] = wght
        limits = {k: v for k, v in limits.items() if k in axes}
        missing = axes - set(limits)
        assert not missing, f"{fam['family']}: unpinned axes {missing}"
        inst = instancer.instantiateVariableFont(font, limits, inplace=False, updateFontNames=False)
        set_names(inst, fam["family"], wght, italic)
        style = "Italic" if italic and wght == 400 else WEIGHT_NAMES[wght] + ("Italic" if italic else "")
        out = OUT / fam["slug"] / f"{fam['family'].replace(' ', '')}-{style}.ttf"
        out.parent.mkdir(parents=True, exist_ok=True)
        inst.save(out)
        print("wrote", out.relative_to(ROOT))
    shutil.copy(fetch(fam["folder"], "OFL.txt"), OUT / fam["slug"] / "OFL.txt")


def build_static(fam):
    for name in fam["files"]:
        dest = OUT / fam["slug"] / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(fetch(fam["folder"], name), dest)
        print("copied", dest.relative_to(ROOT))
    shutil.copy(fetch(fam["folder"], "OFL.txt"), OUT / fam["slug"] / "OFL.txt")


def build_metrics():
    metrics = {}
    for fam in FAMILIES:
        if not fam["mono"]:
            continue
        f = TTFont(next(p for p in (OUT / fam["slug"]).glob("*-Regular.ttf")))
        cmap, hmtx, upm = f.getBestCmap(), f["hmtx"], f["head"].unitsPerEm
        adv = {hmtx[cmap[ord(c)]][0] for c in "iIlmwWM0.@ -~"}
        assert len(adv) == 1, f"{fam['family']} not fixed-pitch: {adv}"
        metrics[fam["family"]] = adv.pop() / upm
    (OUT / "metrics.json").write_text(json.dumps(metrics, indent=2) + "\n")
    print("metrics", metrics)


# Typst always embeds these and falls back to them for symbols our fonts lack
# (♯, ↪, arrows). They count as covered; they are read from the cache, not bundled.
TYPST_EMBEDDED = "https://raw.githubusercontent.com/typst/typst-assets/main/files/fonts/"
EMBEDDED = ["DejaVuSansMono.ttf", "NewCMMath-Regular.otf", "NewCM10-Regular.otf", "LibertinusSerif-Regular.otf"]


def build_coverage():
    """Merged code point ranges the bundled and Typst-embedded fonts cover, so the CLI can warn about the rest."""
    points = set()
    for ttf in sorted(OUT.glob("*/*.ttf")):
        points.update(TTFont(ttf).getBestCmap())
    for name in EMBEDDED:
        dest = CACHE / "typst-embedded" / name
        if not dest.exists():
            dest.parent.mkdir(parents=True, exist_ok=True)
            urllib.request.urlretrieve(TYPST_EMBEDDED + name, dest)
        points.update(TTFont(dest).getBestCmap())
    ranges = []
    for cp in sorted(points):
        if ranges and cp == ranges[-1][1] + 1:
            ranges[-1][1] = cp
        else:
            ranges.append([cp, cp])
    (OUT / "coverage.json").write_text(json.dumps(ranges) + "\n")
    print("coverage", len(points), "code points in", len(ranges), "ranges")


if __name__ == "__main__":
    for fam in FAMILIES:
        build_variable(fam)
    for fam in STATIC:
        build_static(fam)
    build_metrics()
    build_coverage()
