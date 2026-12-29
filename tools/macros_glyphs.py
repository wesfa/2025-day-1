# Builds a two-glyph companion font: a serifed capital I and a footed 1, on the same unit grid and metrics as
# the UI pixel font, so they can be swapped in with unicode-range. The outlines are plain rectangles drawn here.
# Run: pip install fonttools brotli && python3 tools/macros_glyphs.py
import os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

def rects(rs):
    pen = TTGlyphPen(None)
    for x0, y0, x1, y1 in rs:   # clockwise for TrueType outer contours
        pen.moveTo((x0, y0)); pen.lineTo((x0, y1)); pen.lineTo((x1, y1)); pen.lineTo((x1, y0)); pen.closePath()
    return pen.glyph()

TOP, BOT, BAR = 787, -28, 72        # cap top, baseline-ish bottom, one pixel row (matches the UI font's strokes)
glyphs = {
    '.notdef': rects([]),
    # I: top bar, stem, bottom bar (a bare stem is what made I look like l)
    'I': rects([(152, TOP - BAR, 348, TOP), (213, BOT + BAR, 286, TOP - BAR), (152, BOT, 348, BOT + BAR)]),
    # 1: the flag and stem of the original shape plus a foot, so it no longer reads as l
    'one': rects([(152, TOP - BAR, 275, TOP), (275, BOT + BAR, 348, TOP), (152, BOT, 472, BOT + BAR)]),
}
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(list(glyphs))
fb.setupCharacterMap({0x49: 'I', 0x31: 'one'})
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({'.notdef': (500, 0), 'I': (500, 152), 'one': (500, 152)})
fb.setupHorizontalHeader(ascent=1160, descent=-288)
fb.setupOS2(sTypoAscender=880, sTypoDescender=-120, sTypoLineGap=0, usWinAscent=1160, usWinDescent=288)
fb.setupNameTable({'familyName': 'Macros Glyphs', 'styleName': 'Regular'})
fb.setupPost()
fb.font.flavor = 'woff2'
fb.save(os.path.join(os.path.dirname(__file__), '..', 'fonts', 'macros-glyphs.woff2'))
print('ok')
