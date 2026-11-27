#!/usr/bin/env python3
"""Build the bundled static font set for rv-md-paper.

Downloads sources from google/fonts into a cache outside the repo, pins every
variable axis with fontTools varLib.instancer, rewrites the name table by hand
(Typst selects by family + weight + style, and instancer's own renaming needs
STAT), and writes static TTFs plus OFL.txt to fonts/<family-slug>/, then
metrics.json and coverage.json.

Sources come from pinned commits, and every downloaded file is checked against the
SHA-256 recorded in fonts/sources.json, so a rebuild uses exactly the same inputs.
To move to newer upstream fonts, change the commits and run with --update-sources.

Run: uv run --with fonttools==4.68.0 python scripts/build-fonts.py
     MDPDF_FONTS_OUT=/tmp/fonts ... builds elsewhere, to compare with fonts/.
"""
import hashlib
import json
import os
import sys
import shutil
import urllib.parse
import urllib.request
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(os.environ.get("MDPDF_FONTS_OUT", ROOT / "fonts"))
SOURCES = ROOT / "fonts" / "sources.json"
CACHE = Path.home() / ".cache" / "rv-md-paper-fonts"
GOOGLE_FONTS_REV = "c30b221beb0c1da59d563feb91ec8656a1fa972a"
TYPST_ASSETS_REV = "94dcb990edb36311ef85162baa26e4a8205e0bf0"
# Instancing output depends on the fontTools version.
FONTTOOLS = "4.68.0"
RAW = f"https://raw.githubusercontent.com/google/fonts/{GOOGLE_FONTS_REV}/ofl/"
UPDATE = "--update-sources" in sys.argv
recorded = json.loads(SOURCES.read_text())["files"] if SOURCES.exists() and not UPDATE else {}
seen = {}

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
    # After Noto Sans Symbols 2: emoji such as 🚩 ✅ ❌ in one ink colour (no colour emoji).
    dict(family="Noto Emoji", slug="noto-emoji", folder="notoemoji",
         upright="NotoEmoji[wght].ttf", italic=None,
         pins={}, italic_pins={}, upright_pins={},
         styles=[(400, False)], mono=False),
]
# Static fonts copied as-is (already correctly named and weighted).
STATIC = [
    dict(family="Instrument Serif", slug="instrument-serif", folder="instrumentserif",
         files=["InstrumentSerif-Italic.ttf"]),
    dict(family="Spectral", slug="spectral", folder="spectral", files=["Spectral-LightItalic.ttf"]),
    # Last in every fallback list: symbols like ❗ ✓ ✗ ⚠ ★ (no colour emoji).
    dict(family="Noto Sans Symbols 2", slug="noto-sans-symbols-2", folder="notosanssymbols2",
         files=["NotoSansSymbols2-Regular.ttf"]),
]


def download(base, folder, name, rev):
    """A source file, from the cache or the pinned commit, checked against its recorded hash."""
    # The cache is per commit, so changing a commit never reuses the old files.
    dest = CACHE / rev[:12] / folder / name
    key = f"{folder}/{name}"
    if dest.exists() and key in recorded and sha256(dest) != recorded[key]:
        dest.unlink()  # A damaged or altered cache file.
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        url = base + urllib.parse.quote(name)
        print("download", url)
        urllib.request.urlretrieve(url, dest)
    digest = sha256(dest)
    if not UPDATE and recorded.get(key) != digest:
        sys.exit(f"{key}: hash {digest} is not the one in fonts/sources.json; run with --update-sources to accept it")
    seen[key] = digest
    return dest


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def fetch(folder, name):
    return download(RAW + folder + "/", folder, name, GOOGLE_FONTS_REV)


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
    sel = os2.fsSelection & ~(1 | 32 | 64 | 512)  # clear italic, bold, regular, oblique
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
        # The source's own date, not the build time, so a rebuild gives the same bytes.
        inst.recalcTimestamp = False
        inst["head"].modified = font["head"].modified
        inst.save(out)
        print("wrote", out.relative_to(OUT.parent))
    shutil.copy(fetch(fam["folder"], "OFL.txt"), OUT / fam["slug"] / "OFL.txt")


def build_static(fam):
    for name in fam["files"]:
        dest = OUT / fam["slug"] / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(fetch(fam["folder"], name), dest)
        print("copied", dest.relative_to(OUT.parent))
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
TYPST_EMBEDDED = f"https://raw.githubusercontent.com/typst/typst-assets/{TYPST_ASSETS_REV}/files/fonts/"
EMBEDDED = ["DejaVuSansMono.ttf", "NewCMMath-Regular.otf", "NewCM10-Regular.otf", "LibertinusSerif-Regular.otf"]


def build_coverage():
    """Merged code point ranges the bundled and Typst-embedded fonts cover, so the CLI can warn about the rest."""
    points = set()
    for ttf in sorted(OUT.glob("*/*.ttf")):
        points.update(TTFont(ttf).getBestCmap())
    for name in EMBEDDED:
        dest = download(TYPST_EMBEDDED, "typst-embedded", name, TYPST_ASSETS_REV)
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
    import fontTools
    if fontTools.version != FONTTOOLS:
        sys.exit(f"fontTools {fontTools.version} found; the fonts are built with {FONTTOOLS}")
    for fam in FAMILIES:
        build_variable(fam)
    for fam in STATIC:
        build_static(fam)
    build_metrics()
    build_coverage()
    if UPDATE:
        SOURCES.write_text(json.dumps({
            "google/fonts": GOOGLE_FONTS_REV,
            "typst/typst-assets": TYPST_ASSETS_REV,
            "fonttools": FONTTOOLS,
            "files": dict(sorted(seen.items())),
        }, indent=2) + "\n")
        print("recorded", len(seen), "source hashes in", SOURCES)
