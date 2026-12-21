"""Rebuild the UI font on an exact 11px grid and fill in its missing glyphs.

The source is "MS Sans Serif" by lou (fontstruct.com, CC BY-SA 3.0), as shipped
in the 98.css npm package. Its bold has no full stop, comma or slash and neither
weight has umlauts, so this rasterises every glyph at its native size, adds the
missing ones, and writes the pixels back out as squares.

    pip install fonttools brotli pillow
    npm pack 98.css && tar xzf 98.css-*.tgz
    python3 tools/build-fonts.py package/fonts/src fonts
"""
import sys
from PIL import Image, ImageDraw, ImageFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

src, out = sys.argv[1], sys.argv[2]
PX, ASC, DESC = 100, 11, 3          # units per pixel; rows above/below baseline
H = ASC + DESC


def raster(path):
    cmap = TTFont(path).getBestCmap()
    font = ImageFont.truetype(path, 11)
    glyphs = {}
    for code in cmap:
        ch = chr(code)
        if code < 32:
            continue
        adv = round(font.getlength(ch))
        im = Image.new('L', (adv + 6, H), 0)
        ImageDraw.Draw(im).text((2, ASC), ch, font=font, fill=255, anchor='ls')
        px = {(x - 2, y) for x in range(im.width) for y in range(H) if im.getpixel((x, y)) > 127}
        glyphs[ch] = (adv, px)
    return glyphs


def art(adv, top, rows):
    return adv, {(x, top + y) for y, r in enumerate(rows) for x, c in enumerate(r) if c == '#'}


def embolden(g):
    adv, px = g
    return adv + 1, px | {(x + 1, y) for x, y in px}


# Drawn by hand. Row 10 sits on the baseline, capitals start at row 2.
EXTRA = {
    '<': art(6, 4, ['   #', '  #', ' #', '#', ' #', '  #', '   #']),
    '>': art(6, 4, ['#', ' #', '  #', '   #', '  #', ' #', '#']),
    '`': art(4, 2, ['#', ' #']),
    '|': art(3, 2, [' #'] * 11),
    '…': art(11, 10, [' #   #   #']),
    '•': art(5, 6, [' ##', '####', '####', ' ##']),
    '·': art(4, 7, [' #']),
    '°': art(5, 2, [' ##', '#  #', '#  #', ' ##']),
    '×': art(7, 5, ['#   #', ' # #', '  #', ' # #', '#   #']),
    '÷': art(7, 5, ['  #', '', '#####', '', '  #']),
    '±': art(7, 4, ['  #', '  #', '#####', '  #', '  #', '', '#####']),
    '«': art(7, 5, ['  #  #', ' #  #', '#  #', ' #  #', '  #  #']),
    '»': art(7, 5, ['#  #', ' #  #', '  #  #', ' #  #', '#  #']),
    '£': art(7, 2, ['  ##', ' #  #', ' #', ' #', '###', ' #', ' #', ' #', '#####']),
    '€': art(7, 2, ['  ###', ' #', ' #', '####', ' #', '####', ' #', ' #', '  ###']),
    '©': art(11, 2, ['  #####', ' #     #', '#  ###  #', '# #     #', '# #     #', '# #     #', '#  ###  #', ' #     #', '  #####']),
    '®': art(11, 2, ['  #####', ' #     #', '# ####  #', '# #   # #', '# ####  #', '# # #   #', '# #  #  #', ' #     #', '  #####']),
    '™': art(11, 2, ['### #   #', ' #  ## ##', ' #  # # #', ' #  #   #']),
    'ß': art(6, 2, [' ##', '#  #', '#  #', '# #', '# #', '#  #', '#  #', '#  #', '# #']),
    '¿': art(6, 4, ['  #', '', '  #', '  #', ' #', '#', '#   #', ' ###']),
    '¡': art(3, 4, [' #', '', ' #', ' #', ' #', ' #', ' #', ' #', ' #']),
    '←': art(9, 4, ['  #', ' #', '#######', ' #', '  #']),
    '→': art(9, 4, ['    #', '     #', '#######', '     #', '    #']),
    '↑': art(7, 3, ['  #', ' ###', '# # #', '  #', '  #', '  #', '  #']),
    '↓': art(7, 3, ['  #', '  #', '  #', '  #', '# # #', ' ###', '  #']),
    '♥': art(9, 3, [' ## ##', '#######', '#######', ' #####', '  ###', '   #']),
    '♪': art(7, 2, ['  #', '  ##', '  # #', '  #', '  #', '###', '###', '##']),
    '★': art(10, 2, ['    #', '    #', '   ###', '#########', ' #######', '  #####', '  #####', ' ##   ##', ' #     #']),
}
MARKS = {'"': [(-1, 0), (1, 0)], "'": [(1, 0), (0, 1)], '`': [(-1, 0), (0, 1)],
         '^': [(0, 0), (-1, 1), (1, 1)], '~': [(-2, 1), (-1, 0), (0, 1), (1, 0)], 'o': [(0, 0), (-1, 1), (1, 1), (0, 2)]}
ACCENTED = {'ä': 'a"', 'ö': 'o"', 'ü': 'u"', 'Ä': 'A"', 'Ö': 'O"', 'Ü': 'U"', 'é': "e'", 'è': 'e`', 'ê': 'e^', 'ë': 'e"',
            'á': "a'", 'à': 'a`', 'â': 'a^', 'å': 'ao', 'í': "i'", 'ï': 'i"', 'î': 'i^', 'ó': "o'", 'ò': 'o`', 'ô': 'o^',
            'ú': "u'", 'ù': 'u`', 'û': 'u^', 'ñ': 'n~', 'É': "E'", 'Ñ': 'N~', 'ō': 'o-', 'ū': 'u-'}


def accent(glyphs, base, mark):
    adv, px = glyphs[base]
    px = set(px)
    if base == 'i':
        px = {(x, y) for x, y in px if y >= 5}
    xs = [x for x, _ in px]
    mid, top = (min(xs) + max(xs)) // 2, min(y for _, y in px)
    pts = [(-1, 1), (0, 1), (1, 1)] if mark == '-' else MARKS[mark]
    drop = max(y for _, y in pts)
    y0 = max(0, top - 2 - drop)
    return adv, px | {(mid + x, y0 + y) for x, y in pts}


def write(glyphs, bold, path):
    names = {ch: 'g%04X' % ord(ch) for ch in glyphs}
    fb = FontBuilder(11 * PX, isTTF=True)
    fb.setupGlyphOrder(['.notdef', *names.values()])
    fb.setupCharacterMap({ord(ch): n for ch, n in names.items()})
    table, metrics = {}, {}
    empty = TTGlyphPen(None).glyph()
    table['.notdef'], metrics['.notdef'] = empty, (6 * PX, 0)
    for ch, (adv, px) in glyphs.items():
        pen = TTGlyphPen(None)
        for y in range(H):                      # one rectangle per horizontal run
            x = -3
            while x < adv + 6:
                if (x, y) not in px:
                    x += 1
                    continue
                e = x
                while (e, y) in px:
                    e += 1
                a, b, t, u = x * PX, e * PX, (ASC - y) * PX, (ASC - y - 1) * PX
                pen.moveTo((a, u)); pen.lineTo((a, t)); pen.lineTo((b, t)); pen.lineTo((b, u)); pen.closePath()
                x = e
        g = pen.glyph()
        table[names[ch]] = g
        metrics[names[ch]] = (adv * PX, min([x for x, _ in px], default=0) * PX)
    fb.setupGlyf(table)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=ASC * PX, descent=-2 * PX)
    style = 'Bold' if bold else 'Regular'
    fb.setupNameTable({'familyName': 'Clawdows Sans', 'styleName': style,
                       'copyright': 'Based on "MS Sans Serif" by lou, fontstruct.com, CC BY-SA 3.0',
                       'licenseDescription': 'CC BY-SA 3.0', 'licenseInfoURL': 'http://creativecommons.org/licenses/by-sa/3.0/'})
    fb.setupOS2(sTypoAscender=ASC * PX, sTypoDescender=-2 * PX, usWinAscent=ASC * PX, usWinDescent=2 * PX, usWeightClass=700 if bold else 400)
    fb.setupPost()
    fb.font.flavor = 'woff2'
    fb.save(path)


regular = raster(f'{src}/ms-sans-serif/MS Sans Serif.ttf')
bold = raster(f'{src}/ms-sans-serif-bold/MS Sans Serif Bold.ttf')
regular.update({ch: g for ch, g in EXTRA.items() if ch not in regular})
for ch, g in regular.items():
    if ch not in bold or (not bold[ch][1] and g[1]):
        bold[ch] = embolden(g)
for font in (regular, bold):
    for ch, (base, mark) in ACCENTED.items():
        font[ch] = accent(font, base, mark)
    font['\u00a0'] = font[' ']
write(regular, False, f'{out}/ms-sans-serif.woff2')
write(bold, True, f'{out}/ms-sans-serif-bold.woff2')
