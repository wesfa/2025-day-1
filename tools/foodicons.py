#!/usr/bin/env python3
"""Builds the pixel food icons (js/foodart.js) and a preview sheet.

Every icon is original 12x12 pixel art in a warm palette that sits well on the Dusk theme. Shapes that repeat with
different colors (cans, bottles, bowls, chip bags, cartons...) are drawn once as templates whose digit pixels get
filled per food; the rest are drawn by hand below.

  python3 tools/foodicons.py [preview.png]
"""
import sys, os

PAL = {
    'k': '#2b1a12',  # outline (warm near-black)
    'w': '#fff6e6',  # white / cream
    'g': '#c9bdad',  # light gray
    'd': '#8a7d70',  # gray
    'D': '#4e453e',  # dark gray
    's': '#e6e0d6',  # silver
    'r': '#dc4632',  # red
    'R': '#992c1f',  # dark red
    'o': '#f0922f',  # orange
    'O': '#b4601c',  # burnt orange
    'y': '#f6d24a',  # yellow
    'Y': '#c79b22',  # gold
    'c': '#f3e0b5',  # cream / beige
    'T': '#e5bb7f',  # light tan (bread)
    't': '#c98b4f',  # tan (crust)
    'b': '#95603a',  # brown (cooked meat)
    'B': '#5e3b24',  # dark brown
    'm': '#6e4128',  # chocolate
    'M': '#3e2418',  # dark chocolate
    'p': '#f6a7a0',  # pink
    'P': '#d96a68',  # salmon / deep pink
    'G': '#5db04a',  # green
    'H': '#367a2c',  # dark green
    'l': '#b4dc6e',  # light green
    'u': '#4b92dc',  # blue
    'U': '#a6d0f2',  # light blue
    'n': '#2c4c8c',  # navy
    'v': '#9461c8',  # purple
    'V': '#5d3a8c',  # dark purple
    'a': '#ffc864',  # amber highlight
    'e': '#e86fa8',  # magenta (frosting, candy)
}

N = 12
ART = {}


def grid(rows):
    rows = [r for r in rows]
    assert len(rows) == N, (len(rows), rows)
    for r in rows:
        assert len(r) == N, (len(r), r)
        for ch in r:
            assert ch == '.' or ch in PAL or ch.isdigit(), (ch, r)
    return rows


def add(name, rows, fill=None):
    """fill maps template digits -> palette letters."""
    assert name not in ART, name
    fill = fill or {}
    out = []
    for r in grid(rows):
        s = ''.join(fill.get(ch, ch) for ch in r)
        for ch in s:
            assert ch == '.' or ch in PAL, (name, ch)
        out.append(s)
    ART[name] = out


def swap(rows, src, dst):
    """Recolor: each char in src becomes the char at the same spot in dst (all at once)."""
    tr = str.maketrans(src, dst)
    return [r.translate(tr) for r in rows]


def tmpl(rows):
    return grid(rows)


# ---------------------------------------------------------------- templates (digits are per-food colors)
CAN = tmpl([
    '............',
    '...kkkkkk...',
    '..kssssssk..',
    '..kgddddgk..',
    '..k1w1112k..',
    '..k1w1112k..',
    '..k333332k..',
    '..k1w4412k..',
    '..k1w1112k..',
    '..k1w1112k..',
    '..kgssssgk..',
    '...kkkkkk...',
])
TALLCAN = tmpl([
    '...kkkkkk...',
    '...kssssk...',
    '...kgddgk...',
    '...k1w12k...',
    '...k1w32k...',
    '...k1332k...',
    '...k1w32k...',
    '...k1w12k...',
    '...k1w12k...',
    '...k1w12k...',
    '...kssssk...',
    '...kkkkkk...',
])
SHORTCAN = tmpl([
    '............',
    '............',
    '............',
    '..kkkkkkkk..',
    '.ksgsgsgssk.',
    '.kkkkkkkkkk.',
    '.k11111112k.',
    '.k1w3333 2k.'.replace(' ', '1'),
    '.k1w3443 2k.'.replace(' ', '1'),
    '.k11111112k.',
    '.kssssssssk.',
    '..kkkkkkkk..',
])
BOTTLE = tmpl([
    '....kkkk....',
    '....k33k....',
    '....kkkk....',
    '...kw111k...',
    '..kw11112k..',
    '..k444444k..',
    '..k4wwww4k..',
    '..k444444k..',
    '..kw11112k..',
    '..kw11112k..',
    '..k111122k..',
    '...kkkkkk...',
])
SQUEEZE = tmpl([
    '.....kk.....',
    '....k33k....',
    '....k33k....',
    '...kkkkkk...',
    '...k1w11k...',
    '..k1w1112k..',
    '..k1w1112k..',
    '..k444442k..',
    '..k4ww442k..',
    '..k444442k..',
    '..k111122k..',
    '...kkkkkk...',
])
OIL = tmpl([
    '.....kk.....',
    '....k33k....',
    '....kkkk....',
    '....k11k....',
    '....k11k....',
    '...k1111k...',
    '..k1w1112k..',
    '..k1w4412k..',
    '..k1w4412k..',
    '..k1w1112k..',
    '..k111122k..',
    '...kkkkkk...',
])
JAR = tmpl([
    '............',
    '..kkkkkkkk..',
    '..k333333k..',
    '..kkkkkkkk..',
    '.kw1111112k.',
    '.k44444444k.',
    '.k4w4ww4w4k.',
    '.k44444444k.',
    '.kw1111112k.',
    '.kw1111122k.',
    '..kkkkkkkk..',
    '............',
])
TUB = tmpl([
    '.kkkkkkkkkk.',
    '.k33333333k.',
    '.kkkkkkkkkk.',
    '.k1w111112k.',
    '.k1w111112k.',
    '.k44444444k.',
    '.k4wwwwww4k.',
    '.k44444444k.',
    '.k1w111112k.',
    '.k1w111112k.',
    '.k11111122k.',
    '.kkkkkkkkkk.',
])
CUP = tmpl([
    '............',
    '............',
    '............',
    '.kkkkkkkkkk.',
    'k3333333333k',
    '.kkkkkkkkkk.',
    '.kw1111112k.',
    '.k44444444k.',
    '..kw11112k..',
    '..kw11112k..',
    '..k111122k..',
    '...kkkkkk...',
])
DIP = tmpl([
    '............',
    '............',
    '............',
    '............',
    '...kkkkkk...',
    '.kk1a1121kk.',
    'k1211121112k',
    'kkkkkkkkkkkk',
    'k3w33333334k',
    '.k33333334k.',
    '..kkkkkkkk..',
    '............',
])
BOWL = tmpl([
    '............',
    '............',
    '....kkkk....',
    '..kk1213kk..',
    '.k21312131k.',
    'k1213121312k',
    'kkkkkkkkkkkk',
    'k4w44444445k',
    '.k44444445k.',
    '..k444455k..',
    '...kkkkkk...',
    '............',
])
SOUP = tmpl([
    '....g..g....',
    '...g..g.....',
    '....g..g....',
    '..kkkkkkkk..',
    '.k11211121k.',
    'k1131113111k',
    'kkkkkkkkkkkk',
    'k4w44444445k',
    '.k44444445k.',
    '..k444455k..',
    '...kkkkkk...',
    '............',
])
CEREAL = tmpl([
    '............',
    '............',
    '....kkkk....',
    '..kk1231kk..',
    '.k12313231k.',
    'kw1321w132wk',
    'kkkkkkkkkkkk',
    'k4w44444445k',
    '.k44444445k.',
    '..k444455k..',
    '...kkkkkk...',
    '............',
])
CARTON = tmpl([
    '....kkkk....',
    '...k1111k...',
    '..kwwwwwwk..',
    '..kkkkkkkk..',
    '..k111111k..',
    '..k1wwww1k..',
    '..k1w33w1k..',
    '..k1wwww1k..',
    '..k111111k..',
    '..kwwwwwwk..',
    '..kwwwwwgk..',
    '..kkkkkkkk..',
])
GLASS = tmpl([
    '............',
    '..kkkkkkkk..',
    '..kUUUUUUk..',
    '..k1w1132k..',
    '..k1w1112k..',
    '..k1w1112k..',
    '..k1w1112k..',
    '..k1w1112k..',
    '...k1w12k...',
    '...k1112k...',
    '...kkkkkk...',
    '............',
])
MUG = tmpl([
    '..g..g......',
    '...g..g.....',
    '..g..g......',
    '.kkkkkkkk...',
    '.k1111111k..',
    '.k4w44445kkk',
    '.k4w44445k.k',
    '.k4w44445k.k',
    '.k4w44445kkk',
    '.k4444445k..',
    '..kkkkkkk...',
    '............',
])
ICECUP = tmpl([
    '.......kk...',
    '......kk....',
    '..kkkkkkkk..',
    '..kUUUUUUk..',
    '.kkkkkkkkkk.',
    '.k1w111112k.',
    '.k1w111112k.',
    '..k1w1112k..',
    '..k1w1112k..',
    '..k1w3132k..',
    '...k3132k...',
    '...kkkkkk...',
])
BAG = tmpl([
    '.kkkkkkkkkk.',
    '.kddddddddk.',
    '.kkkkkkkkkk.',
    '.k1w111112k.',
    '.k1w111112k.',
    '.k33344333k.',
    '.k33444433k.',
    '.k1w111112k.',
    '.k1w111112k.',
    '.k11111122k.',
    '.kddddddddk.',
    '.kkkkkkkkkk.',
])
WRAPPER = tmpl([
    '............',
    '............',
    '............',
    'kkkkkkkkkkkk',
    'kdk1w1112kdk',
    'kdk333333kdk',
    'kdk3ww333kdk',
    'kdk111122kdk',
    'kkkkkkkkkkkk',
    '............',
    '............',
    '............',
])
CUBE = tmpl([
    '............',
    '............',
    '...kkkkkkkk.',
    '..k1111111k.',
    '.k1111111kk.',
    'kkkkkkkkk3k.',
    'k22222222k3k',
    'k22222222k3k',
    'k22222222kk.',
    'kkkkkkkkkk..',
    '............',
    '............',
])
DISC = tmpl([   # a round slice seen from above
    '............',
    '....kkkk....',
    '..kk1111kk..',
    '.k11211121k.',
    '.k11112111k.',
    'k1211111121k'[:12],
    'k1112111211k',
    '.k12111111k.',
    '.k11112121k.',
    '..kk1111kk..',
    '....kkkk....',
    '............',
])
STACK = tmpl([  # stacked deli slices
    '............',
    '............',
    '..kkkkkkkk..',
    '.k11111111k.',
    'k2222222222k',
    'k1111111111k',
    'k2222222222k',
    'k1111111111k',
    '.k22222222k.',
    '..kkkkkkkk..',
    '............',
    '............',
])
WEDGE = tmpl([
    '............',
    '.......kk...',
    '.....kk11k..',
    '...kk11111k.',
    '.kk11111111k',
    'k2222222222k',
    'k2322222322k',
    'k2222322222k',
    'k2222222232k',
    'kkkkkkkkkkkk',
    '............',
    '............',
])
CONE = tmpl([
    '....kkkk....',
    '...k1111k...',
    '..k1w11112k.'[:12],
    '..k1111112k.'[:12],
    '..kkkkkkkk..',
    '..kTtTtTtk..',
    '...kTtTtk...',
    '...ktTtTk...',
    '....kTtk....',
    '....ktTk....',
    '.....kk.....',
    '............',
])
PILL = tmpl([   # sliced round fruit / veg half, for kiwi, citrus etc
    '............',
    '............',
    '...kkkkkk...',
    '..k111111k..',
    '.k12222221k.',
    'k1223332221k'[:12],
    'k1233433221k'[:12],
    'k1223332221k'[:12],
    '.k12222221k.',
    '..k111111k..',
    '...kkkkkk...',
    '............',
])
DONUT = tmpl([
    '............',
    '...kkkkkk...',
    '..k112131k..',
    '.k13111211k.',
    'k1121kk1311k'[:12],
    'k131k..k121k',
    'k211k..k111k',
    'k1131kk1121k',
    '.k22222222k.',
    '..k222222k..',
    '...kkkkkk...',
    '............',
])
CANDYBAR = tmpl([
    '............',
    '............',
    '..kkkkkkkkk.',
    '.k11111111kk',
    'k3333333333k',
    'k3ww3333332k',
    'k3333333332k',
    'k2222222222k',
    '.kkkkkkkkkk.',
    '............',
    '............',
    '............',
])
SANDWICH = tmpl([   # triangle half sandwich, fillings 1 2 3
    '............',
    '.kk.........',
    '.kTkk.......',
    '.kTTTkk.....',
    '.kTcTTTkk...',
    '.k1TcTTTTkk.',
    '.k21TcTTTTTk',
    '.k321TTTTTtk',
    '.kk321ttttkk',
    '...kk32kkk..',
    '.....kkk....',
    '............',
])
BURGER = tmpl([
    '............',
    '...kkkkkk...',
    '..kTTcTTTk..',
    '.kTwTTTwTTk.',
    '.kTTTTTTTTk.',
    'k1111111111k',
    'kk22222222kk',
    'k3333333333k',
    'kbbbbbbbbbbk',
    '.kTTTTTTTTk.',
    '..kkkkkkkk..',
    '............',
])
SLICE = tmpl([   # pizza slice; 1 = cheese, 2 = topping
    '............',
    '.kkkkkkkkkk.',
    'kttttttttttk',
    'kTTTTTTTTTTk',
    '.k1121111k..'.replace('k..', 'k..')[:12] if False else '.k11211112k.',
    '..k111121k..',
    '..k121111k..',
    '...k1121k...',
    '...k1111k...',
    '....k12k....',
    '....k11k....',
    '.....kk.....',
])
TAKEOUT = tmpl([
    '....kk.kk...',
    '...k..k.....',
    '..kkkkkkkk..',
    '.k11111111k.',
    'kkkkkkkkkkkk',
    'kwwwwwwwwwwk',
    '.kwww22wwwk.',
    '.kww2ww2wwk.',
    '.kwww22wwwk.',
    '..kwwwwwwk..',
    '..kkkkkkkk..',
    '............',
])
POUCH = tmpl([
    '.....kk.....',
    '....k33k....',
    '....kkkk....',
    '...kw111k...',
    '..kw11112k..',
    '..k1w1112k..',
    '..k144412k..',
    '..k1w4412k..',
    '..k1w1112k..',
    '..k111122k..',
    '..kkkkkkkk..',
    '............',
])
TRAY = tmpl([
    '............',
    '............',
    '............',
    'kkkkkkkkkkkk',
    'k11112222k3k',
    'k11112222k3k',
    'k1111kkkkk3k',
    'k1111k3333kk',
    'k1111k3333kk',
    'kkkkkkkkkkkk',
    '............',
    '............',
])
SHAKER = tmpl([
    '.....kk.....',
    '....kddk....',
    '...kkkkkk...',
    '..kddddddk..',
    '..kkkkkkkk..',
    '..kUwUUUUk..',
    '..k1w1112k..',
    '..k1w1112k..',
    '..k1w1112k..',
    '..k111112k..',
    '..k111122k..',
    '..kkkkkkkk..',
])
SPRAY = tmpl([
    '....kk......',
    '....kgk.....',
    '...kkkkk....',
    '...kddddk...',
    '..kkkkkkkk..',
    '..k1w1112k..',
    '..k1w1112k..',
    '..k333332k..',
    '..k1w1112k..',
    '..k1w1112k..',
    '..kssssssk..',
    '..kkkkkkkk..',
])
SMOOTHIE = tmpl([
    '.......kk...',
    '......kk....',
    '.kkkkkkkkkk.',
    'kssssssssssk',
    '.kkkkkkkkkk.',
    '.k1w111112k.',
    '.k1w121112k.',
    '..k1w1112k..',
    '..k1w1212k..',
    '..k111112k..',
    '...k1122k...',
    '...kkkkkk...',
])
BOX = tmpl([   # small box (raisins, juice box, cereal)
    '............',
    '...kkkkkkk..',
    '..k1111111k.',
    '.kkkkkkkk1k.',
    '.k333333k1k.',
    '.k3ww333k1k.',
    '.k344443k1k.',
    '.k344443k1k.',
    '.k333333k1k.',
    '.k333333kk..',
    '.kkkkkkkk...',
    '............',
])
WRAP = tmpl([   # burrito / wrap seen from the side, filling showing at the cut end
    '............',
    '............',
    '..kkkkkkk...',
    '.kcTccTckkk.',
    'kcTccTcck12k',
    'kTccTccTk23k',
    'kcTccTcck31k',
    'kccTccTck12k',
    'ktttttttkkk.',
    '.kkkkkkkk...',
    '............',
    '............',
])


def T(name, t, **kw):
    add(name, t, {k[1:]: v for k, v in kw.items()})


# ---------------------------------------------------------------- drinks
T('soda_cola', CAN, _1='r', _2='R', _3='w', _4='w')
T('soda_diet', CAN, _1='s', _2='g', _3='r', _4='r')
T('soda_lemon', CAN, _1='G', _2='H', _3='y', _4='y')
T('soda_citrus', CAN, _1='l', _2='G', _3='r', _4='y')
T('soda_root', CAN, _1='b', _2='B', _3='w', _4='c')
T('soda_ginger', CAN, _1='G', _2='H', _3='c', _4='Y')
T('soda_orange', CAN, _1='o', _2='O', _3='w', _4='w')
T('sparkling', CAN, _1='U', _2='u', _3='w', _4='w')
T('energy', TALLCAN, _1='M', _2='D', _3='G')
T('energy_blue', TALLCAN, _1='u', _2='n', _3='s')
T('energy_white', TALLCAN, _1='w', _2='g', _3='u')
T('energy_red', TALLCAN, _1='r', _2='R', _3='w')
T('tea_can', TALLCAN, _1='l', _2='G', _3='p')
T('water', BOTTLE, _1='U', _2='u', _3='u', _4='w')
T('sports_orange', BOTTLE, _1='o', _2='O', _3='w', _4='M')
T('sports_blue', BOTTLE, _1='u', _2='n', _3='w', _4='w')
T('sports_red', BOTTLE, _1='r', _2='R', _3='w', _4='w')
T('sports_purple', BOTTLE, _1='v', _2='V', _3='w', _4='w')
T('sports_pink', BOTTLE, _1='p', _2='P', _3='w', _4='u')
T('sports_green', BOTTLE, _1='l', _2='G', _3='w', _4='M')
T('coconut_water', BOTTLE, _1='w', _2='g', _3='G', _4='G')
T('kombucha', BOTTLE, _1='O', _2='B', _3='M', _4='c')
T('vitamin_water', BOTTLE, _1='v', _2='V', _3='w', _4='w')
T('kefir', BOTTLE, _1='w', _2='g', _3='u', _4='U')
T('rtd_shake', BOTTLE, _1='w', _2='g', _3='D', _4='u')
T('rtd_red', BOTTLE, _1='w', _2='g', _3='r', _4='r')
T('rtd_choc', BOTTLE, _1='m', _2='M', _3='w', _4='c')
T('rtd_navy', BOTTLE, _1='w', _2='g', _3='n', _4='n')
T('rtd_green', BOTTLE, _1='w', _2='g', _3='G', _4='G')
T('juice_oj', GLASS, _1='o', _2='O', _3='a')
T('juice_apple', GLASS, _1='y', _2='Y', _3='a')
T('juice_grape', GLASS, _1='v', _2='V', _3='p')
T('juice_cran', GLASS, _1='r', _2='R', _3='p')
T('lemonade', GLASS, _1='y', _2='Y', _3='l')
T('tea_iced', GLASS, _1='t', _2='b', _3='y')
T('tea_sweet', GLASS, _1='b', _2='B', _3='y')
T('coffee', MUG, _1='M', _4='w', _5='g')
T('coffee_cream', MUG, _1='b', _4='w', _5='g')
T('latte', MUG, _1='c', _4='u', _5='n')
T('cocoa', MUG, _1='m', _4='r', _5='R')
T('green_tea', MUG, _1='l', _4='G', _5='H')
T('iced_coffee', ICECUP, _1='b', _2='B', _3='c')
T('cold_brew', ICECUP, _1='M', _2='M', _3='m')
T('iced_latte', ICECUP, _1='t', _2='b', _3='c')
T('frappe', SMOOTHIE, _1='t', _2='c')
T('boba', ICECUP, _1='T', _2='t', _3='M')
T('smoothie_berry', SMOOTHIE, _1='P', _2='p')
T('smoothie_protein', SMOOTHIE, _1='T', _2='c')
T('smoothie_green', SMOOTHIE, _1='l', _2='G')
T('preworkout', SHAKER, _1='r', _2='R')
T('shaker', SHAKER, _1='T', _2='t')
T('electrolyte', POUCH, _1='u', _2='n', _3='w', _4='w')
T('juice_box', BOX, _1='o', _3='y', _4='o')

# ---------------------------------------------------------------- shakes & bars
T('powder', TUB, _1='M', _2='D', _3='r', _4='w')
T('powder_blue', TUB, _1='n', _2='M', _3='w', _4='U')
T('powder_plant', TUB, _1='G', _2='H', _3='w', _4='w')
T('gainer', TUB, _1='r', _2='R', _3='M', _4='w')
T('creatine', TUB, _1='w', _2='g', _3='u', _4='u')
T('pb_powder', TUB, _1='t', _2='b', _3='r', _4='c')
T('bar_blue', WRAPPER, _1='u', _2='n', _3='w')
T('bar_gold', WRAPPER, _1='y', _2='Y', _3='M')
T('bar_red', WRAPPER, _1='r', _2='R', _3='w')
T('bar_dark', WRAPPER, _1='M', _2='D', _3='a')
T('bar_purple', WRAPPER, _1='v', _2='V', _3='w')
T('bar_orange', WRAPPER, _1='o', _2='O', _3='w')
T('bar_white', WRAPPER, _1='w', _2='g', _3='M')
T('bar_green', WRAPPER, _1='G', _2='H', _3='y')
T('bar_clear', WRAPPER, _1='T', _2='t', _3='s')

# ---------------------------------------------------------------- dairy
T('milk', CARTON, _1='r', _3='U')
T('milk_2', CARTON, _1='u', _3='U')
T('milk_1', CARTON, _1='n', _3='U')
T('milk_skim', CARTON, _1='v', _3='U')
T('milk_uf', CARTON, _1='D', _3='u')
T('milk_choc', CARTON, _1='m', _3='M')
T('milk_almond', CARTON, _1='T', _3='t')
T('milk_oat', CARTON, _1='Y', _3='T')
T('milk_soy', CARTON, _1='G', _3='l')
T('cream', CARTON, _1='y', _3='c')
T('egg_whites', CARTON, _1='Y', _3='y')
T('yogurt', CUP, _1='w', _2='g', _3='s', _4='u')
T('yogurt_berry', CUP, _1='w', _2='g', _3='s', _4='P')
T('yogurt_skyr', CUP, _1='w', _2='g', _3='s', _4='n')
T('cottage', CUP, _1='w', _2='g', _3='u', _4='U')
T('sour_cream', CUP, _1='w', _2='g', _3='G', _4='G')
T('cream_cheese', CUP, _1='w', _2='g', _3='s', _4='s')
T('pudding', CUP, _1='m', _2='M', _3='s', _4='y')
T('jello', CUP, _1='r', _2='R', _3='s', _4='w')
T('fruit_cup', CUP, _1='o', _2='O', _3='s', _4='y')
T('applesauce', CUP, _1='c', _2='T', _3='s', _4='r')
T('froyo', CUP, _1='p', _2='P', _3='p', _4='w')
T('pint', CUP, _1='U', _2='u', _3='U', _4='w')
T('cheddar', WEDGE, _1='o', _2='O', _3='O')
T('swiss', WEDGE, _1='c', _2='T', _3='t')
T('mozz', WEDGE, _1='w', _2='c', _3='c')
T('pepperjack', WEDGE, _1='c', _2='T', _3='r')
T('parmesan', WEDGE, _1='T', _2='t', _3='t')
T('feta', CUBE, _1='w', _2='c', _3='g')
T('butter', CUBE, _1='y', _2='Y', _3='Y')
T('ice_cream', CONE, _1='w', _2='c')
T('ice_cream_choc', CONE, _1='m', _2='M')
T('ice_cream_berry', CONE, _1='p', _2='P')
T('whipped', SPRAY, _1='w', _2='g', _3='u')
T('cooking_spray', SPRAY, _1='y', _2='Y', _3='r')

# ---------------------------------------------------------------- sauces, spreads, oils
T('ketchup', SQUEEZE, _1='r', _2='R', _3='w', _4='w')
T('mustard', SQUEEZE, _1='y', _2='Y', _3='r', _4='w')
T('bbq', SQUEEZE, _1='R', _2='B', _3='M', _4='c')
T('mayo', JAR, _1='w', _2='g', _3='u', _4='u')
T('ranch', SQUEEZE, _1='w', _2='g', _3='G', _4='G')
T('hot_sauce', OIL, _1='r', _2='R', _3='y', _4='y')
T('sriracha', SQUEEZE, _1='r', _2='R', _3='G', _4='w')
T('buffalo', SQUEEZE, _1='o', _2='O', _3='r', _4='w')
T('soy_sauce', OIL, _1='M', _2='M', _3='r', _4='w')
T('teriyaki', OIL, _1='B', _2='M', _3='G', _4='c')
T('sweet_chili', SQUEEZE, _1='o', _2='r', _3='G', _4='w')
T('dressing', OIL, _1='o', _2='O', _3='G', _4='w')
T('dressing_white', OIL, _1='c', _2='T', _3='u', _4='w')
T('balsamic', OIL, _1='M', _2='M', _3='D', _4='c')
T('honey_mustard', SQUEEZE, _1='Y', _2='O', _3='y', _4='w')
T('olive_oil', OIL, _1='l', _2='G', _3='M', _4='c')
T('veg_oil', OIL, _1='y', _2='Y', _3='y', _4='w')
T('coconut_oil', JAR, _1='w', _2='g', _3='H', _4='G')
T('pb', JAR, _1='t', _2='b', _3='r', _4='c')
T('almond_butter', JAR, _1='b', _2='B', _3='G', _4='c')
T('nutella', JAR, _1='m', _2='M', _3='w', _4='w')
T('honey', JAR, _1='y', _2='Y', _3='d', _4='O')
T('jam', JAR, _1='v', _2='V', _3='d', _4='w')
T('jam_red', JAR, _1='r', _2='R', _3='d', _4='w')
T('marinara', JAR, _1='r', _2='R', _3='G', _4='y')
T('alfredo', JAR, _1='c', _2='T', _3='G', _4='w')
T('pesto', JAR, _1='G', _2='H', _3='d', _4='c')
T('pickles', JAR, _1='l', _2='G', _3='G', _4='w')
T('overnight_oats', JAR, _1='T', _2='c', _3='s', _4='p')
T('hummus', DIP, _1='T', _2='t', _3='w', _4='g')
T('guac', DIP, _1='G', _2='H', _3='w', _4='g')
T('salsa', DIP, _1='r', _2='G', _3='w', _4='g')
T('queso', DIP, _1='y', _2='o', _3='w', _4='g')
T('tzatziki', DIP, _1='w', _2='l', _3='u', _4='n')
T('gravy', DIP, _1='b', _2='B', _3='w', _4='g')
T('tartar', DIP, _1='c', _2='l', _3='w', _4='g')
T('sour_dip', DIP, _1='w', _2='G', _3='u', _4='n')

# ---------------------------------------------------------------- snacks in bags, boxes
T('chips', BAG, _1='y', _2='Y', _3='r', _4='o')
T('chips_red', BAG, _1='r', _2='R', _3='y', _4='o')
T('chips_orange', BAG, _1='o', _2='O', _3='y', _4='r')
T('chips_purple', BAG, _1='v', _2='V', _3='y', _4='r')
T('chips_green', BAG, _1='G', _2='H', _3='y', _4='o')
T('chips_blue', BAG, _1='u', _2='n', _3='y', _4='o')
T('chips_black', BAG, _1='D', _2='M', _3='y', _4='o')
T('chips_white', BAG, _1='w', _2='g', _3='G', _4='o')
T('veggie_straws', BAG, _1='l', _2='G', _3='w', _4='r')
T('protein_chips', BAG, _1='M', _2='D', _3='w', _4='y')
T('fruit_snacks', BAG, _1='v', _2='V', _3='w', _4='e')
T('raisins', BOX, _1='r', _3='r', _4='v')
T('cereal_box', BOX, _1='y', _3='u', _4='y')
T('chip_can', TALLCAN, _1='r', _2='R', _3='y')
T('tuna_can', SHORTCAN, _1='u', _2='n', _3='w', _4='u')
T('salmon_can', SHORTCAN, _1='P', _2='R', _3='w', _4='P')
T('chicken_can', SHORTCAN, _1='y', _2='Y', _3='w', _4='o')
T('sardines', SHORTCAN, _1='r', _2='R', _3='s', _4='d')
T('tuna_pouch', POUCH, _1='u', _2='n', _3='s', _4='w')
T('applesauce_pouch', POUCH, _1='r', _2='R', _3='G', _4='c')
T('yogurt_tube', POUCH, _1='p', _2='P', _3='w', _4='w')

# ---------------------------------------------------------------- bowls, soups, cereals
T('rice', BOWL, _1='w', _2='c', _3='w', _4='u', _5='n')
T('rice_brown', BOWL, _1='T', _2='t', _3='c', _4='u', _5='n')
T('rice_spanish', BOWL, _1='o', _2='O', _3='r', _4='w', _5='g')
T('fried_rice', BOWL, _1='T', _2='G', _3='o', _4='r', _5='R')
T('quinoa', BOWL, _1='c', _2='T', _3='t', _4='G', _5='H')
T('couscous', BOWL, _1='y', _2='Y', _3='c', _4='o', _5='O')
T('oatmeal', BOWL, _1='T', _2='c', _3='m', _4='w', _5='g')
T('grits', BOWL, _1='w', _2='c', _3='y', _4='w', _5='g')
T('mac', BOWL, _1='o', _2='y', _3='O', _4='u', _5='n')
T('beans_black', BOWL, _1='M', _2='D', _3='B', _4='o', _5='O')
T('beans_pinto', BOWL, _1='t', _2='b', _3='T', _4='o', _5='O')
T('beans_red', BOWL, _1='R', _2='r', _3='B', _4='o', _5='O')
T('beans_refried', BOWL, _1='b', _2='B', _3='t', _4='o', _5='O')
T('beans_baked', BOWL, _1='O', _2='R', _3='b', _4='w', _5='g')
T('chickpeas', BOWL, _1='T', _2='t', _3='c', _4='G', _5='H')
T('lentils', BOWL, _1='O', _2='t', _3='b', _4='w', _5='g')
T('corn_bowl', BOWL, _1='y', _2='Y', _3='a', _4='G', _5='H')
T('peas_bowl', BOWL, _1='G', _2='l', _3='H', _4='w', _5='g')
T('mixed_veg', BOWL, _1='G', _2='o', _3='y', _4='w', _5='g')
T('stirfry_veg', BOWL, _1='G', _2='r', _3='y', _4='M', _5='D')
T('salad', BOWL, _1='G', _2='l', _3='r', _4='w', _5='g')
T('caesar', BOWL, _1='l', _2='c', _3='T', _4='w', _5='g')
T('coleslaw', BOWL, _1='w', _2='l', _3='o', _4='u', _5='n')
T('pasta_salad', BOWL, _1='y', _2='r', _3='G', _4='w', _5='g')
T('potato_salad', BOWL, _1='c', _2='y', _3='G', _4='w', _5='g')
T('rice_bowl', BOWL, _1='w', _2='t', _3='G', _4='M', _5='D')
T('burrito_bowl', BOWL, _1='w', _2='M', _3='r', _4='M', _5='D')
T('poke', BOWL, _1='r', _2='w', _3='l', _4='M', _5='D')
T('famous_bowl', BOWL, _1='w', _2='o', _3='y', _4='r', _5='R')
T('granola', BOWL, _1='t', _2='T', _3='b', _4='w', _5='g')
T('nuts', BOWL, _1='t', _2='b', _3='T', _4='u', _5='n')
T('trail_mix', BOWL, _1='t', _2='m', _3='r', _4='u', _5='n')
T('peanuts', BOWL, _1='T', _2='t', _3='b', _4='r', _5='R')
T('pistachios', BOWL, _1='l', _2='T', _3='G', _4='u', _5='n')
T('seeds', BOWL, _1='D', _2='w', _3='d', _4='o', _5='O')
T('pumpkin_seeds', BOWL, _1='l', _2='G', _3='w', _4='o', _5='O')
T('chia', BOWL, _1='D', _2='g', _3='M', _4='w', _5='g')
T('popcorn_bowl', BOWL, _1='w', _2='y', _3='c', _4='r', _5='R')
T('olives', BOWL, _1='H', _2='M', _3='G', _4='w', _5='g')
T('dried_fruit', BOWL, _1='R', _2='m', _3='o', _4='w', _5='g')
T('berries_bowl', BOWL, _1='n', _2='r', _3='V', _4='w', _5='g')
T('candy', BOWL, _1='r', _2='y', _3='u', _4='w', _5='g')
T('candy_choc', BOWL, _1='o', _2='G', _3='r', _4='w', _5='g')
T('gummies', BOWL, _1='r', _2='G', _3='y', _4='w', _5='g')
T('cereal_rings', CEREAL, _1='T', _2='t', _3='T', _4='u', _5='n')
T('cereal_honey', CEREAL, _1='Y', _2='O', _3='y', _4='u', _5='n')
T('cereal_flakes', CEREAL, _1='o', _2='Y', _3='O', _4='u', _5='n')
T('cereal_cinnamon', CEREAL, _1='t', _2='b', _3='T', _4='r', _5='R')
T('cereal_bran', CEREAL, _1='b', _2='M', _3='m', _4='u', _5='n')
T('cereal_wheat', CEREAL, _1='T', _2='t', _3='c', _4='G', _5='H')
T('cereal_charms', CEREAL, _1='T', _2='e', _3='y', _4='u', _5='n')
T('cereal_rice', CEREAL, _1='c', _2='T', _3='w', _4='u', _5='n')
T('cereal_fruity', CEREAL, _1='r', _2='G', _3='y', _4='u', _5='n')
T('cereal_choc', CEREAL, _1='m', _2='M', _3='m', _4='u', _5='n')
T('soup', SOUP, _1='o', _2='O', _3='y', _4='u', _5='n')
T('soup_noodle', SOUP, _1='y', _2='c', _3='o', _4='w', _5='g')
T('soup_tomato', SOUP, _1='r', _2='R', _3='w', _4='w', _5='g')
T('chili', SOUP, _1='R', _2='r', _3='b', _4='o', _5='O')
T('stew', SOUP, _1='b', _2='O', _3='o', _4='w', _5='g')

# ---------------------------------------------------------------- deli, cheese stack, tofu-ish cubes
T('deli_ham', STACK, _1='p', _2='P')
T('deli_turkey', STACK, _1='c', _2='T')
T('deli_beef', STACK, _1='P', _2='R')
T('deli_bologna', STACK, _1='p', _2='d')
T('cheese_slices', STACK, _1='o', _2='O')
T('salami', DISC, _1='R', _2='w')
T('pepperoni', DISC, _1='r', _2='R')
T('canadian_bacon', DISC, _1='p', _2='P')
T('tofu', CUBE, _1='w', _2='c', _3='g')
T('tempeh', CUBE, _1='T', _2='t', _3='b')
T('seitan', CUBE, _1='t', _2='b', _3='B')
T('cornbread', CUBE, _1='y', _2='Y', _3='O')
T('brownie', CUBE, _1='m', _2='M', _3='M')
T('crispy_treat', CUBE, _1='c', _2='T', _3='t')
T('sugar', CUBE, _1='w', _2='s', _3='g')
T('lasagna', CUBE, _1='r', _2='y', _3='R')
T('meatloaf', CUBE, _1='R', _2='b', _3='B')
T('cheesecake', CUBE, _1='c', _2='w', _3='T')

# ---------------------------------------------------------------- jars & spreads done; cups of food
T('kiwi', PILL, _1='b', _2='G', _3='l', _4='M')
T('orange_half', PILL, _1='o', _2='a', _3='o', _4='y')
T('grapefruit', PILL, _1='O', _2='P', _3='p', _4='w')
T('cucumber_slice', PILL, _1='H', _2='l', _3='w', _4='l')
T('lemon', PILL, _1='Y', _2='y', _3='a', _4='w')
T('donut', DONUT, _1='e', _2='t', _3='w')
T('donut_glazed', DONUT, _1='T', _2='t', _3='a')
T('donut_choc', DONUT, _1='m', _2='t', _3='e')
T('bagel', DONUT, _1='T', _2='t', _3='c')
T('bagel_wheat', DONUT, _1='t', _2='b', _3='T')
T('choc_bar', CANDYBAR, _1='s', _2='M', _3='m')
T('candy_bar', CANDYBAR, _1='M', _2='M', _3='m')
T('wafer_bar', CANDYBAR, _1='r', _2='M', _3='m')
T('caramel_bar', CANDYBAR, _1='y', _2='M', _3='m')
T('dark_choc', CANDYBAR, _1='M', _2='D', _3='M')
T('sandwich', SANDWICH, _1='l', _2='p', _3='y')
T('sandwich_turkey', SANDWICH, _1='l', _2='c', _3='o')
T('sandwich_pbj', SANDWICH, _1='t', _2='v', _3='T')
T('sandwich_blt', SANDWICH, _1='G', _2='r', _3='R')
T('sandwich_tuna', SANDWICH, _1='l', _2='c', _3='w')
T('grilled_cheese', SANDWICH, _1='o', _2='y', _3='o')
T('burger', BURGER, _1='y', _2='G', _3='b')
T('burger_double', BURGER, _1='y', _2='b', _3='b')
T('burger_chicken', BURGER, _1='l', _2='w', _3='o')
T('burger_veggie', BURGER, _1='l', _2='r', _3='H')
T('sloppy_joe', BURGER, _1='R', _2='r', _3='b')
T('pizza', SLICE, _1='y', _2='r')
T('pizza_cheese', SLICE, _1='y', _2='Y')
T('pizza_veg', SLICE, _1='y', _2='G')
T('takeout', TAKEOUT, _1='w', _2='r')
T('takeout_orange', TAKEOUT, _1='o', _2='r')
T('takeout_noodle', TAKEOUT, _1='y', _2='r')
T('frozen_meal', TRAY, _1='w', _2='G', _3='b')
T('lunchbox', TRAY, _1='T', _2='o', _3='p')
T('bento', TRAY, _1='w', _2='y', _3='c')
T('meal_prep', TRAY, _1='w', _2='G', _3='T')
T('burrito', WRAP, _1='w', _2='M', _3='r')
T('wrap', WRAP, _1='l', _2='c', _3='w')
T('breakfast_burrito', WRAP, _1='y', _2='b', _3='o')
T('frozen_burrito', WRAP, _1='b', _2='o', _3='B')
T('crunchwrap', WRAP, _1='b', _2='y', _3='l')

# ---------------------------------------------------------------- hand-drawn
add('chicken', [   # grilled chicken breast with grill marks
    '............',
    '......kkkk..',
    '....kkcBcTk.',
    '...kccBccBTk',
    '..kccBccBcTk',
    '.kccBccBccBk',
    '.kcBccBccBTk',
    'kcBccBccBTk.',
    'kBccBccBTk..',
    'kTTBTTBkk...',
    '.kkkkkk.....',
    '............',
])
add('drumstick', [
    '............',
    '.....kkkk...',
    '....koaooOk.',
    '...koaoooOk.',
    '...kaoooOOk.',
    '...koooOOOk.',
    '....kOoOOk..',
    '...kwkkkk...',
    '..kwk.......',
    '.kwwk.......',
    'kwwk........',
    '.kk.........',
])
add('drumstick_roast', ART['drumstick'] and [r.replace('o', 't').replace('O', 'b').replace('a', 'T') for r in ART['drumstick']])
add('wing', [
    '............',
    '............',
    '.kkk........',
    'koaok.......',
    'kooOk.......',
    'kooOOk..kkk.',
    '.koooOkkoaok',
    '.kOooooooOOk',
    '..kOOoooOOk.',
    '...kkOOOkk..',
    '.....kkk....',
    '............',
])
add('wing_buffalo', [r.replace('o', 'r').replace('O', 'R').replace('a', 'o') for r in ART['wing']])
add('nuggets', [
    '............',
    '..kkkk......',
    '.koaook.....',
    '.kooOOk.kkk.',
    '.kOOOk.koaok',
    '..kkk.kooOOk',
    '......kOOOk.',
    '..kkkk.kkk..',
    '.koaook.....',
    '.kooOOk.....',
    '..kOOOk.....',
    '...kkk......',
])
add('tenders', [
    '............',
    '.kkk........',
    'koaok.......',
    'kooOk..kkk..',
    '.kooOk.koak.',
    '..kooOkkooOk',
    '...kooOkooOk',
    '....kOOkkooOk'[:12],
    '.....kk.kOOk',
    '.........kk.',
    '............',
    '............',
])
add('tots', [
    '............',
    '............',
    '..kkk..kkk..',
    '.kyayk.kyayk',
    '.kyYYk.kyYYk',
    '..kkk.kkk.k.',
    '.....kyayk..',
    '.kkk.kyYYk..',
    'kyayk.kkk...',
    'kyYYk.......',
    '.kkk........',
    '............',
])
add('roast_chicken', [
    '............',
    '.kk......kk.',
    'kwwk....kwwk',
    '.kwk....kwk.',
    '..kokkkkok..',
    '.koaoooooOk.',
    'koaoooooooOk',
    'kooooooooOOk',
    'kOoooooooOOk',
    '.kOOOOOOOOk.',
    '..kkkkkkkk..',
    '............',
])
add('ground_meat', [
    '............',
    '............',
    '............',
    '....kkkk....',
    '..kkbtBbkk..',
    '.kbBtbbtBbk.',
    'kbtbBbtbBtbk',
    'kBbtbBbbtbBk',
    'kggggggggggk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('ground_turkey', [r.replace('b', 't').replace('B', 'b').replace('t', 'T') if False else r for r in [
    '............',
    '............',
    '............',
    '....kkkk....',
    '..kktTtbkk..',
    '.ktbTttTbtk.',
    'kTtTbtTtbTtk',
    'ktTtbtTttTbk',
    'kggggggggggk',
    '.kkkkkkkkkk.',
    '............',
    '............',
]])
add('pulled_pork', [
    '............',
    '............',
    '............',
    '....kkkk....',
    '..kkbRbRkk..',
    '.kRbRbbRbRk.',
    'kbRbRbRbRbRk',
    'kRbbRbRbbRbk',
    'kggggggggggk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('patty', [
    '............',
    '............',
    '............',
    '..kkkkkkkk..',
    '.kbtbbBbtbk.',
    'kbbBbtbbBbbk',
    'kBbbbBbbbbBk',
    '.kBBBBBBBBk.',
    '..kkkkkkkk..',
    '............',
    '............',
    '............',
])
add('patty_veg', [r.replace('b', 'H').replace('B', 'D').replace('t', 'G') for r in ART['patty']])
add('hashbrown', [r.replace('b', 'o').replace('B', 'O').replace('t', 'y') for r in ART['patty']])
add('steak', [
    '............',
    '............',
    '...kkkkkk...',
    '..kcbbBbbkk.',
    '.kcbBbbBbbbk',
    'kcbbbBbbBbbk',
    'kcbBbbBbbbk.',
    'kcbbbBbbbk..',
    '.kccbbbbck..',
    '..kkkkkkk...',
    '............',
    '............',
])
add('steak_raw', [r.replace('b', 'r').replace('B', 'R') for r in ART['steak']])
add('pork_chop', [
    '............',
    '............',
    '..kkkkkkk...',
    '.kTtTTTtTk..',
    'kTtTTtTTTTk.',
    'kTTTtTTwwTk.',
    'kTTtTTkwwk..',
    '.kTTTTkwk...',
    '..kkkkkwk...',
    '......kwk...',
    '......kk....',
    '............',
])
add('lamb_chop', [r.replace('T', 'b').replace('t', 'B') for r in ART['pork_chop']])
add('ribs', [
    '............',
    '............',
    '..kk.kk.kk..',
    '..kw.kw.kw..',
    '.kkkkkkkkkk.',
    'kRbRRbRRbRRk',
    'kRRbRRbRRbRk',
    'kbRRbRRbRRbk',
    '.kkkkkkkkkk.',
    '..kw.kw.kw..',
    '..kk.kk.kk..',
    '............',
])
add('salmon', [
    '............',
    '............',
    '............',
    '...kkkkkkk..',
    '..kPpPpPpPk.',
    '.kPpPpPpPpPk',
    'kPpPpPpPpPk.',
    'kPPPPPPPPk..',
    '.kkkkkkkk...',
    '............',
    '............',
    '............',
])
add('tuna_steak', [r.replace('P', 'R').replace('p', 'r') for r in ART['salmon']])
add('smoked_salmon', [r.replace('P', 'o').replace('p', 'P') for r in ART['salmon']])
add('fish', [
    '............',
    '............',
    '...kkkkk....',
    '..kUUUUUk.kk',
    '.kUkUUUUUkUk',
    'kUUUUUUUUUUk',
    'kuUUUUUUUuk.',
    '.kuuuuuuukuk',
    '..kuuuuuk.kk',
    '...kkkkk....',
    '............',
    '............',
])
add('fish_fried', [r.replace('U', 'o').replace('u', 'O') for r in ART['fish']])
add('fish_white', [r.replace('U', 'w').replace('u', 'g') for r in ART['fish']])
add('fish_sticks', [
    '............',
    '.kkkkkkkkk..',
    '.koaoooooOk.',
    '.kOOOOOOOOk.',
    '..kkkkkkkkk.',
    '..koaoooooOk',
    '..kOOOOOOOOk',
    '.kkkkkkkkkk.',
    '.koaoooooOk.',
    '.kOOOOOOOOk.',
    '.kkkkkkkkkk.',
    '............',
])
add('shrimp', [
    '............',
    '.....kkkk...',
    '...kkPpPpk..',
    '..kPpkkkPpk.',
    '.kpPk...kPk.',
    '.kPpk....k..',
    '.kpPk.......',
    '..kPpk..kk..',
    '...kpPkkrrk.',
    '....kkkkrk..',
    '........k...',
    '............',
])
add('shrimp_fried', [r.replace('P', 'o').replace('p', 'O') for r in ART['shrimp']])
add('crab', [
    '............',
    '.kk......kk.',
    'krrk....krrk',
    'krk......krk',
    '.krkkkkkkrk.',
    '..krrrrrrk..',
    '.krrwkkwrrk.',
    'kkrrrrrrrrkk',
    'k.krrrrrrk.k',
    '..k.kkkk.k..',
    '............',
    '............',
])
add('scallop', [
    '............',
    '............',
    '....kkkk....',
    '..kkcwcwkk..',
    '.kcwcwcwcwk.',
    'kcwcwcwcwcwk',
    'kwcwcwcwcwck',
    '.kcwcwcwcwk.',
    '..kkcwcwkk..',
    '...kkkkkk...',
    '............',
    '............',
])
add('egg', [
    '............',
    '....kkkk....',
    '...kwwwwk...',
    '..kwwwwwwk..',
    '..kwwwwwgk..',
    '.kwwwwwwwgk.',
    '.kwwwwwwwgk.',
    '.kwwwwwwggk.',
    '.kgwwwwwggk.',
    '..kggggggk..',
    '...kkkkkk...',
    '............',
])
add('egg_boiled', [
    '............',
    '............',
    '............',
    '...kkkkkk...',
    '..kwwwwwwk..',
    '.kwwyyyywwk.',
    '.kwyyYYyywk.',
    '.kwyyyyyywk.',
    '.kwwyyyywwk.',
    '..kwwwwwwk..',
    '...kkkkkk...',
    '............',
])
add('egg_fried', [
    '............',
    '............',
    '..kkkkk.....',
    '.kwwwwwkkk..',
    'kwwwwwwwwwk.',
    'kwwwkkkwwwwk',
    'kwwkyayykwwk',
    'kwwkyyyykwk.',
    '.kwwkkkkwwk.',
    '.kwwwwwwwk..',
    '..kkkkkkk...',
    '............',
])
add('scrambled', [
    '............',
    '............',
    '............',
    '............',
    '...kkkkk....',
    '..kyayykkk..',
    '.kyyYyyayyk.',
    'kyaYyyYyyYyk',
    'kggggggggggk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('omelet', [
    '............',
    '............',
    '............',
    '.....kkkk...',
    '...kkyyyyk..',
    '..kyyyyyyyk.',
    '.kyyyGyyryyk',
    'kyyyyyyYyyyk',
    'kYyyyyyyyyYk',
    '.kYYYYYYYYk.',
    '..kkkkkkkk..',
    '............',
])
add('egg_bites', [
    '............',
    '............',
    '............',
    '..kkk..kkk..',
    '.kyayk.kyayk'[:12],
    '.kyrYk.kyGYk'[:12],
    '.kYYYk.kYYYk'[:12],
    '..kkk..kkk..',
    '............',
    '............',
    '............',
    '............',
])
add('bacon', [
    '............',
    '..kkk..kkkk.',
    '.kRRRkkRRRRk',
    'kpppppppppk.',
    'kRRRRkkRRRk.',
    '.kkkk..kkk..',
    '..kkk..kkkk.',
    '.kRRRkkRRRRk',
    'kpppppppppk.',
    'kRRRRkkRRRk.',
    '.kkkk..kkk..',
    '............',
])
add('bacon_turkey', [r.replace('R', 'O').replace('p', 'T') for r in ART['bacon']])
add('sausage', [
    '............',
    '............',
    '..kkkkkk....',
    '.kbtttbbk...',
    'kbbbbbbbBk..',
    '.kBBBBBBk...',
    '...kkkkkkk..',
    '..kbtttbbbk.',
    '.kbbbbbbbBBk',
    '..kBBBBBBBk.',
    '...kkkkkkk..',
    '............',
])
add('sausage_light', swap(ART['sausage'], 'btB', 'TcT'))
add('sausage_red', [r.replace('b', 'R').replace('t', 'r').replace('B', 'M') for r in ART['sausage']])
add('frank', [r.replace('b', 'r').replace('t', 'p').replace('B', 'R') for r in ART['sausage']])
add('hotdog', [
    '............',
    '............',
    '............',
    '..kkkkkkkk..',
    '.kTTTTTTTTk.',
    'krryrryrryrk',
    'kRrrrrrrrrRk',
    'ktTTTTTTTTtk',
    '.kttttttttk.',
    '..kkkkkkkk..',
    '............',
    '............',
])
add('hotdog_bun', [r.replace('r', 'T').replace('R', 't').replace('y', 'T') for r in ART['hotdog']])
add('brat_bun', [r.replace('r', 'b').replace('R', 'B').replace('y', 'y') for r in ART['hotdog']])
add('corndog', [
    '.....kkk....',
    '....koaok...',
    '....kooOk...',
    '....koaOk...',
    '....kooOk...',
    '....koaOk...',
    '....kooOk...',
    '.....kOk....',
    '.....kwk....',
    '.....kwk....',
    '.....kwk....',
    '.....kk.....',
])
add('jerky', [
    '............',
    '.....kk.....',
    '....kBbk....',
    '...kbBbk....',
    '...kBbBk....',
    '..kbBbBk....',
    '..kBbBbk....',
    '.kbBbBk.....',
    '.kBbBbk.....',
    'kbBbBk......',
    '.kkkk.......',
    '............',
])
add('meat_stick', [
    '.......kk...',
    '......kRbk..',
    '......kbRk..',
    '.....kRbk...',
    '.....kbRk...',
    '....kRbk....',
    '....kbRk....',
    '...kRbk.....',
    '...kbRk.....',
    '..kRbk......',
    '..kkk.......',
    '............',
])
add('pod', [
    '............',
    '........kk..',
    '......kkGk..',
    '....kkGlGk..',
    '...kGlGGk...',
    '..kGGlGk....',
    '.kGlGGk.....',
    '.kGGlk......',
    'kGGkk.......',
    'kkk.........',
    '............',
    '............',
])
add('meatballs', [
    '............',
    '............',
    '............',
    '............',
    '..kkk..kkk..',
    '.kbtbkkbtbk.',
    '.kbbBkkbbBk.',
    '.kRkkrrkkRk.',
    'kgrrrrrrrrgk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('scoop', [
    '............',
    '............',
    '............',
    '....kkkk....',
    '...kcwcck...',
    '..kccccwck..',
    '.kcwcccccck.',
    'kGkkkkkkkkGk',
    'kGlGlGlGlGlk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('scoop_egg', [r.replace('c', 'y').replace('w', 'c') for r in ART['scoop']])
add('cookie', [
    '............',
    '....kkkk....',
    '..kkTTTTkk..',
    '.kTmTTTTmTk.',
    '.kTTTTmTTTk.',
    'kTTmTTTTTmTk',
    'kTTTTTmTTTTk',
    '.kTmTTTTmTk.',
    '.kTTTmTTTtk.',
    '..kkttttkk..',
    '....kkkk....',
    '............',
])
add('cookie_oat', [r.replace('m', 'B').replace('T', 't').replace('t', 't') for r in ART['cookie']])
add('oreo', [
    '............',
    '............',
    '...kkkkkk...',
    '..kMmMmMmk..',
    '.kMmMMMMmMk.',
    '.kkkkkkkkkk.',
    '.kwwwwwwwwk.',
    '.kkkkkkkkkk.',
    '.kMmMMMMmMk.',
    '..kMmMmMmk..',
    '...kkkkkk...',
    '............',
])
add('snack_cake', [r.replace('M', 'T').replace('m', 't') for r in ART['oreo']])
add('pb_cup', [
    '............',
    '............',
    '...kkkkkk...',
    '..kmmmmmmk..',
    '.kmMmmmmMmk.',
    'kkkkkkkkkkkk',
    'kOtOtOtOtOtk',
    '.kOtOtOtOtk.',
    '..kOtOtOtk..',
    '...kkkkkk...',
    '............',
    '............',
])
add('gummy_bear', [
    '............',
    '..kk....kk..',
    '.krrk..krrk.',
    '.krrkkkkrrk.',
    '..krrrrrrk..',
    '..krkrrkrk..',
    '...krrrrk...',
    '..krrrrrrk..',
    '.krrRrrRrrk.',
    '.krrrrrrrrk.',
    '..krk..krk..',
    '...k....k...',
])
add('popsicle', [
    '............',
    '....kkkk....',
    '...krrrrk...',
    '...krwrRk...',
    '...krwrRk...',
    '...koooOk...',
    '...koyoOk...',
    '...kyyyYk...',
    '...kyyyYk...',
    '....kkkk....',
    '.....tk.....',
    '.....kk.....',
])
add('ice_cream_sandwich', [
    '............',
    '............',
    '............',
    '.kkkkkkkkkk.',
    'kMmMmMmMmMmk',
    'kkkkkkkkkkkk',
    'kwwwwwwwwwwk',
    'kkkkkkkkkkkk',
    'kMmMmMmMmMmk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('popcorn', [
    '............',
    '..kk.kk.kk..',
    '.kwwkwckwwk.',
    'kwcwwkwwcwk.',
    '.kwwcwwcwwk.',
    'krwrwrwrwrk.',
    '.krwrwrwrwk.',
    '.krwrwrwrwk.',
    '..krwrwrwk..',
    '..krwrwrwk..',
    '..kkkkkkkk..',
    '............',
])
add('pretzel', [
    '............',
    '.kkkk..kkkk.',
    'kbtwbkkbwtbk',
    'kbk.kbbk.kbk',
    'kbk..kk..kbk',
    'kbbkbkkbkbbk',
    '.kbbk..kbbk.',
    '..kbwkkbbk..',
    '...kkbbkk...',
    '.....kk.....',
    '............',
    '............',
])
add('crackers', [
    '............',
    '............',
    '.kkkkkkkkkk.',
    '.kTTTTTTTTk.',
    '.kTtTTtTTtk.',
    '.kTTTTTTTTk.',
    '.kTtTTtTTtk.',
    '.kTTTTTTTTk.',
    '.kTtTTtTTtk.',
    '.kTTTTTTTTk.',
    '.kkkkkkkkkk.',
    '............',
])
add('saltines', [r.replace('T', 'c').replace('t', 'T') for r in ART['crackers']])
add('crackers_cheese', [r.replace('T', 'o').replace('t', 'O') for r in ART['crackers']])
add('graham', [r.replace('T', 'O').replace('t', 'b') for r in ART['crackers']])
add('triscuit', [r for r in [
    '............',
    '............',
    '.kkkkkkkkkk.',
    '.ktbtbtbtbk.',
    '.kbtbtbtbtk.',
    '.ktbtbtbtbk.',
    '.kbtbtbtbtk.',
    '.ktbtbtbtbk.',
    '.kbtbtbtbtk.',
    '.ktbtbtbtbk.',
    '.kkkkkkkkkk.',
    '............',
]])
add('rice_cake', [
    '............',
    '............',
    '...kkkkkk...',
    '..kcwcwcck..',
    '.kwcwcwcwck.',
    'kcwcwcwcwcck',
    'kwcwcwcwcwck',
    'kTTTTTTTTTTk',
    '.kTTTTTTTTk.',
    '..kkkkkkkk..',
    '............',
    '............',
])
add('ritz', [
    '............',
    '............',
    '...kkkkkk...',
    '..kooooook..',
    '.kooOooOook.',
    'kooooooooOok',
    'koOooOooooOk',
    'kooooooOoook',
    '.kOooooooOk.',
    '..kOOOOOOk..',
    '...kkkkkk...',
    '............',
])
add('cheese_puffs', [
    '............',
    '.kkk........',
    'kooOk..kkk..',
    '.kooOk.kooOk',
    '..kOOk..kOk.',
    '...kk..kkk..',
    '.kkk..kooOk.',
    'kooOkkooOk..',
    '.kOOkkkOOk..',
    '..kk...kk...',
    '............',
    '............',
])
add('tortilla_chip', [
    '............',
    '......k.....',
    '.....kyk....',
    '....kyyyk...',
    '...kyYyyyk..',
    '..kyyyyYyyk.',
    '.kyYyyyyyyyk',
    'kkkkkkkkkkkk',
    '............',
    '............',
    '............',
    '............',
])
add('seaweed', [
    '............',
    '............',
    '.kkkkkkkkkk.',
    '.kHDHDHDHDk.',
    '.kDHHDHHDHk.',
    '.kHDHDHDHDk.',
    '.kDHHDHHDHk.',
    '.kHDHDHDHDk.',
    '.kDHHDHHDHk.',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('cupcake', [
    '............',
    '.....kk.....',
    '....krrk....',
    '...kekkek...',
    '..keweeeek..',
    '.keweeeeeek.',
    '.kkkkkkkkkk.',
    '.kuwuwuwuwk.',
    '..kuwuwuwk..',
    '..kuwuwuwk..',
    '..kkkkkkkk..',
    '............',
])
add('cake', [
    '............',
    '............',
    '.......kk...',
    '.....kkMMk..',
    '...kkMMMMMk.',
    '.kkMMMMMMMMk',
    'kmmmmmmmmmmk',
    'kMMMMMMMMMMk',
    'kmmmmmmmmmmk',
    'kMMMMMMMMMMk',
    'kkkkkkkkkkkk',
    '............',
])
add('pie', [
    '............',
    '............',
    '.......kk...',
    '.....kktTk..',
    '...kktTtTTk.',
    '.kktTtTtTtTk',
    'kTTTTTTTTTTk',
    'kyrryrryrryk',
    'krrrrrrrrrrk',
    'kTTTTTTTTTTk',
    'kkkkkkkkkkkk',
    '............',
])
add('pot_pie', [
    '............',
    '............',
    '...kkkkkk...',
    '..kTtTTtTk..',
    '.kTTtTTtTTk.',
    'kTtTTkkTTtTk',
    'kTTtTTtTTtTk',
    'kkkkkkkkkkkk',
    'kssssssssssk',
    '.kssssssssk.',
    '..kkkkkkkk..',
    '............',
])
add('shepherd_pie', [r.replace('T', 'w').replace('t', 'c') for r in ART['pot_pie']])
add('toaster_pastry', [
    '............',
    '.kkkkkkkkkk.',
    '.kTTTTTTTTk.',
    '.kTeeeeeeTk.',
    '.kTewerewTk.',
    '.kTeeeeeeTk.',
    '.kTereweeTk.',
    '.kTeeeeeeTk.',
    '.kTewereeTk.',
    '.kTTTTTTTTk.',
    '.kkkkkkkkkk.',
    '............',
])
add('muffin', [
    '............',
    '...kkkkkk...',
    '..kTtTTtTk..',
    '.kTnTTtTnTk.',
    'kTTtTnTTtTTk',
    'kkkkkkkkkkkk',
    '.kdsddsddsk.'[:12],
    '..kdsddsdk..',
    '..kdsddsdk..',
    '..kkkkkkkk..',
    '............',
    '............',
])
add('english_muffin', [
    '............',
    '............',
    '............',
    '..kkkkkkkk..',
    '.kTcTcTcTck.',
    'kcTcTcTcTcTk',
    'kttttttttttk',
    '.kttttttttk.',
    '..kkkkkkkk..',
    '............',
    '............',
    '............',
])
add('bun', [
    '............',
    '............',
    '...kkkkkk...',
    '..kTTTTTTk..',
    '.kTTcTTTTTk.',
    'kTTTTTTTTTTk',
    'kttttttttttk',
    'kkkkkkkkkkkk',
    'kTTTTTTTTTTk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('roll', [
    '............',
    '............',
    '............',
    '...kkkkkk...',
    '..kTTcTTTk..',
    '.kTcTTTTTtk.',
    'kTTTTTTTTttk',
    'kttttttttttk',
    '.kkkkkkkkkk.',
    '............',
    '............',
    '............',
])
add('biscuit', [r.replace('T', 'y').replace('t', 'Y').replace('c', 'a') for r in ART['roll']])
add('croissant', [
    '............',
    '............',
    '............',
    '...kkkkkk...',
    '..kOoOoOoOk.',
    '.kOoOoOoOoOk',
    'kOoOkkkkOoOk',
    'kOok....kOOk',
    '.kk......kk.',
    '............',
    '............',
    '............',
])
add('bread', [
    '............',
    '..kkkkkkkk..',
    '.kttttttttk.',
    'kttccccccttk',
    'ktccccccccdk'.replace('d', 't'),
    'ktccccccccdk'.replace('d', 't'),
    '.ktccccccdk.'.replace('d', 't'),
    '.ktccccccdk.'.replace('d', 't'),
    '.ktccccccdk.'.replace('d', 't'),
    '.ktccccccdk.'.replace('d', 't'),
    '.kttttttttk.',
    '.kkkkkkkkkk.',
])
add('bread_wheat', [r.replace('c', 'T').replace('t', 'b') for r in ART['bread']])
add('bread_rye', [r.replace('c', 't').replace('t', 'B') if False else r.replace('t', 'B').replace('c', 'b') for r in ART['bread']])
add('toast', [
    '............',
    '..kkkkkkkk..',
    '.kbbbbbbbbk.',
    'kbbTTTTTTbbk',
    'kbTyTTTTTTbk',
    'kbTTTyyTTTbk',
    '.kbTTTTyTbk.',
    '.kbTyTTTTbk.',
    '.kbTTTTTTbk.',
    '.kbTTTyTTbk.',
    '.kbbbbbbbbk.',
    '.kkkkkkkkkk.',
])
add('french_toast', [r.replace('T', 'o').replace('y', 'a').replace('b', 'O') for r in ART['toast']])
BAGELSW = tmpl([
    '............',
    '............',
    '..kkkkkkkk..',
    '.ktTTTTTTtk.',
    'kttttttttttk',
    'k1111111111k',
    'k2222222222k',
    'kttttttttttk',
    '.ktTTTTTTtk.',
    '..kkkkkkkk..',
    '............',
    '............',
])
T('bagel_cc', BAGELSW, _1='w', _2='w')
T('bagel_lox', BAGELSW, _1='w', _2='P')
add('bagel_egg', [
    '............',
    '............',
    '..kkkkkkkk..',
    '.ktTTTTTTtk.',
    'kttttttttttk',
    'kyyyyyyyyyyk',
    'kooooooooook',
    'kttttttttttk',
    '.ktTTTTTTtk.',
    '..kkkkkkkk..',
    '............',
    '............',
])
add('breakfast_sandwich', [
    '............',
    '............',
    '..kkkkkkkk..',
    '.kTcTcTcTck.',
    'kttttttttttk',
    'kyyyyyyyyyyk',
    'kpPpPpPpPpPk',
    'kttttttttttk',
    '.kTTTTTTTTk.',
    '..kkkkkkkk..',
    '............',
    '............',
])
add('biscuit_sandwich', [r.replace('T', 'y').replace('t', 'Y').replace('c', 'a') for r in ART['breakfast_sandwich']])
add('croissant_sandwich', [
    '............',
    '............',
    '...kkkkkk...',
    '..kOoOoOoOk.',
    '.kOoOoOoOoOk',
    'kyyyyyyyyyyk',
    'kPpPpPpPpPpk',
    'kOoOoOoOoOok',
    '.kOOOOOOOOk.',
    '..kkkkkkkk..',
    '............',
    '............',
])
add('sub', [
    '............',
    '............',
    '............',
    '..kkkkkkkk..',
    '.kTTcTTcTTk.',
    'kTTTTTTTTTTk',
    'kGlGlGlGlGlk',
    'kpryprypryPk'[:12],
    'kttttttttttk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('cheesesteak', [
    '............',
    '............',
    '............',
    '..kkkkkkkk..',
    '.kTTcTTcTTk.',
    'kTTTTTTTTTTk',
    'kybybybybyyk',
    'kbbBbbBbbBbk',
    'kttttttttttk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('taco', [
    '............',
    '............',
    '............',
    '...kkkkkk...',
    '.kkGrGyGrkk.',
    'kyGlyrlGyGyk',
    'kybbbbbbbbyk',
    'kyyyyyyyyyyk',
    '.kYyyyyyyYk.',
    '..kkkkkkkk..',
    '............',
    '............',
])
add('quesadilla', [
    '............',
    '............',
    '......k.....',
    '.....kTk....',
    '....kTyTk...',
    '...kTyoyTk..',
    '..kTyyyyyTk.',
    '.kTtyoyyytTk'[:12],
    'kkkkkkkkkkkk',
    '............',
    '............',
    '............',
])
add('nachos', [
    '............',
    '............',
    '...k...k....',
    '..kyk.kyk.k.',
    '.kyYykyyykyk',
    'kyyoyyyoyyyk',
    'koyooyGyoyok'[:12],
    'kkkkkkkkkkkk',
    'kssssssssssk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('fajitas', [
    '............',
    '............',
    '............',
    '..kkkkkkkk..',
    '.krGoyrGoyk.',
    'kGyrbGrbyGrk',
    'kDDDDDDDDDDk',
    '.kDDDDDDDDkkk'[:12],
    '..kkkkkkkk.kk'[:12],
    '............',
    '............',
    '............',
])
add('sushi', [
    '............',
    '............',
    '..kkk..kkk..',
    '.kHHHkkHHHk.',
    'kHwrwHHwywHk',
    'kHwwwHHwwwHk',
    '.kHHHkkHHHk.',
    '..kkk..kkk..',
    '............',
    '............',
    '............',
    '............',
])
add('pancakes', [
    '............',
    '....kkkk....',
    '....kyyk....',
    '..kkkkkkkk..',
    '.kOOOOOOOOk.',
    'kTtOTtTTtOTk',
    'kkkkkkkkkkkk',
    'kTtTTtTTtTTk',
    'kkkkkkkkkkkk',
    'kTtTTtTTtTTk',
    'kggggggggggk',
    '.kkkkkkkkkk.',
])
add('waffle', [
    '............',
    '............',
    '.kkkkkkkkkk.',
    '.kTtTtTtTtk.',
    '.kttttttttk.',
    '.kTtTtTtTtk.',
    '.kttttttttk.',
    '.kTtTtTtTtk.',
    '.kttttttttk.',
    '.kTtTtTtTtk.',
    '.kkkkkkkkkk.',
    '............',
])
add('syrup', [
    '.....kk.....',
    '....kRRk....',
    '....kkkk....',
    '....kOOk....',
    '...kOOOOk...',
    '..kOOOOOOk..',
    '..kOwwwwOk..',
    '..kOwOOwOk..',
    '..kOwwwwOk..',
    '..kOOOOOOk..',
    '..kkkkkkkk..',
    '............',
])
add('maple', [r.replace('O', 'o').replace('R', 'b') for r in ART['syrup']])
add('noodles', [
    '.........kk.',
    '........kk..',
    '.......kk...',
    '..kkkkkkkkk.',
    '.kyyYyyYyyk.',
    'kyYyyYyyYyyk',
    'kkkkkkkkkkkk',
    'krrrrrrrrrrk',
    '.krrwrrwrrk.',
    '..krrrrrrk..',
    '...kkkkkk...',
    '............',
])
add('ramen', [
    '.........kk.',
    '........kk..',
    '.......kk...',
    '..kkkkkkkkk.',
    '.kywyGyrwyk.',
    'kyYyyYyyYyyk',
    'kkkkkkkkkkkk',
    'kwwwwwwwwwwk',
    '.kwrwrwrwrk.',
    '..kwwwwwwk..',
    '...kkkkkk...',
    '............',
])
add('cup_noodles', [
    '............',
    '.kkkkkkkkkk.',
    '.kssssssssk.',
    '.kkkkkkkkkk.',
    '.kwwwwwwwwk.',
    '..krrrrrrk..',
    '..kwwwwwwk..',
    '..kwyyyywk..',
    '..kwwwwwwk..',
    '...krrrrk...',
    '...kkkkkk...',
    '............',
])
add('pasta', [
    '............',
    '............',
    '............',
    '....kkkk....',
    '..kkyYyykk..',
    '.kyYyRRyYyk.',
    'kyYyRrRRyYyk',
    'kYyyyRRyyyYk',
    'kggggggggggk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('pasta_meat', [r.replace('R', 'b').replace('r', 'R') for r in ART['pasta']])
add('pasta_alfredo', [r.replace('R', 'w').replace('r', 'c') for r in ART['pasta']])
add('pasta_plain', [r.replace('R', 'Y').replace('r', 'y') for r in ART['pasta']])
add('pasta_pesto', [r.replace('R', 'G').replace('r', 'H') for r in ART['pasta']])
add('spaghetti_meatballs', [
    '............',
    '............',
    '............',
    '...kk..kk...',
    '..kbbkkbbk..',
    '.kyBBRRBByk.',
    'kyYyRrRRyYyk',
    'kYyyyRRyyyYk',
    'kggggggggggk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('potato', [
    '............',
    '............',
    '....kkkkk...',
    '..kkTTtttkk.',
    '.kTTtttbtttk',
    'kTttbtttttbk',
    'kTtttttbtttk',
    'ktttbttttbbk',
    '.kttttbtbbk.',
    '..kkbbbbkk..',
    '....kkkk....',
    '............',
])
add('sweet_potato', swap(ART['potato'], 'tTb', 'OoR'))
add('potatoes_small', [
    '............',
    '............',
    '............',
    '..kkk.......',
    '.krprk.kkk..',
    '.kpRrkkrprk.',
    '..kkkkkpRrk.',
    '...krprkkk..',
    '...kpRrk....',
    '....kkk.....',
    '............',
    '............',
])
add('roasted_potatoes', [
    '............',
    '............',
    '............',
    '..kkk..kkk..',
    '.kyaok.kyaok',
    '.kyoOk.kyoOk',
    '..kkkkkkkk..',
    '...kyaokyak.'[:12],
    '...kyoOkyOk.'[:12],
    '...kkkk.kk..',
    '............',
    '............',
])
add('mashed', [
    '............',
    '............',
    '............',
    '....kkkk....',
    '..kkwwwwkk..',
    '.kwwwbbwwwk.',
    'kwwwbBbbwwwk',
    'kwwwwbbwwwwk',
    'kggggggggggk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('stuffing', [r.replace('w', 't').replace('b', 'G').replace('B', 'T') for r in ART['mashed']])
add('steak_potato', [
    '............',
    '............',
    '............',
    '............',
    '.kkkk.kkkkk.',
    'kbBbbkkccyck',
    'kbbBbkkcccck',
    'kBbbbkkbbbbk',
    'kggggggggggk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('fries', [
    '............',
    '..kykykykk..',
    '.kykykykykk.',
    '.kyYyYyYyYk.',
    'krrrrrrrrrrk',
    'krrrrrrrrrrk',
    '.krrrrrrrrk.',
    '.krrrrrrrrk.',
    '..krrrrrrk..',
    '..krrrrrrk..',
    '..kkkkkkkk..',
    '............',
])
add('fries_curly', [r.replace('y', 'o').replace('Y', 'O').replace('r', 'u') for r in ART['fries']])
add('fries_waffle', [r.replace('r', 'r').replace('y', 'y').replace('Y', 'O') for r in ART['fries']][:1] + [
    '..kykokykk..',
    '.kyoykyokyk.'[:12],
    '.kOyOyOyOyk.',
    'krrrrrrrrrrk',
    'krrwrrrrrrrk',
    '.krrrrrrrrk.',
    '.krrrrrrrrk.',
    '..krrrrrrk..',
    '..krrrrrrk..',
    '..kkkkkkkk..',
    '............',
])
add('fries_sweet', [r.replace('y', 'o').replace('Y', 'O').replace('r', 'w') for r in ART['fries']])
add('banana', [
    '..........k.',
    '.........kBk',
    '........kyk.',
    '.......kyyk.',
    '......kyyYk.',
    '.....kyyYk..',
    '...kkyyyYk..',
    'kkkyyyyYk...',
    'kyyyyyYk....',
    '.kYYYYk.....',
    '..kkkk......',
    '............',
])
add('apple', [
    '.....kk.kk..',
    '.....kBkGGk.',
    '..kkkkBkkk..',
    '.krrrrrrrrk.',
    'krwrrrrrrrRk',
    'krwrrrrrrrRk',
    'krrrrrrrrrRk',
    'krrrrrrrrRRk',
    '.krrrrrrRRk.',
    '.kRrrRRrRRk.',
    '..kkk..kkk..',
    '............',
])
add('apple_green', [r.replace('r', 'G').replace('R', 'H').replace('w', 'l').replace('G', 'G') if True else r for r in ART['apple']])
add('apple_slices', [
    '............',
    '............',
    '..kk....kk..',
    '.kcrk..kcrk.',
    'kccrk..kccrk',
    'kccrk..kccrk',
    'kcrk....kcrk'[:12],
    '.kk......kk.',
    '............',
    '............',
    '............',
    '............',
])
add('pear', [
    '......k.....',
    '......kB....',
    '.....kkkk...',
    '....klllk...',
    '....klllk...',
    '...klllllk..',
    '..klllllllk.',
    '.kllllllllGk',
    '.klllllllGGk',
    '.kGllllllGGk',
    '..kGGGGGGGk.',
    '...kkkkkkk..',
])
add('orange', [
    '......kk....',
    '.....kGGk...',
    '...kkkkkkk..',
    '..koaooooOk.',
    '.koaoooooOOk',
    '.koooooooOOk',
    '.kooooOoooOk',
    '.koooooooOOk',
    '..kooooooOk.',
    '..kOooooOOk.',
    '...kkkkkkk..',
    '............',
])
add('clementine', [
    '............',
    '......kk....',
    '.....kGGk...',
    '....kkkkkk..',
    '...koaoooOk.',
    '..koaooooOOk',
    '..kooooooOOk',
    '..koooooOOOk',
    '...kOooOOOk.',
    '....kkkkkk..',
    '............',
    '............',
])
add('peach', [
    '......kk....',
    '.....kGGk...',
    '...kkkkkkk..',
    '..kppoppPPk.',
    '.kpppopppPPk',
    '.kpopPopppPk',
    '.kooopPpPPPk',
    '.koooooPPPPk',
    '..kooooPPPk.',
    '..kOooPPPPk.',
    '...kkkkkkk..',
    '............',
])
add('plum', [r.replace('p', 'v').replace('P', 'V').replace('o', 'v').replace('O', 'V') for r in ART['peach']])
add('nectarine', [r.replace('p', 'r').replace('P', 'R').replace('o', 'o') for r in ART['peach']])
add('mango', [
    '............',
    '..........k.',
    '......kkkGk.',
    '....kkyyyk..',
    '...kyyyoook.',
    '..kyyyooooOk',
    '.kyyooooorOk',
    '.kyooooorrRk',
    '.koooorrrRk.',
    '..kOrrrRRk..',
    '...kkkkkk...',
    '............',
])
add('grapes', [
    '.....kk.....',
    '.....kB.....',
    '..kkkkkkk...',
    '.kvVkvVkvVk.',
    '.kVVkVVkVVk.',
    '..kkvVkvVkk.',
    '..kkVVkVVkk.',
    '...kkkvVkk..',
    '....kkVVkk..',
    '......kk....',
    '............',
    '............',
])
add('grapes_green', [r.replace('v', 'l').replace('V', 'G') for r in ART['grapes']])
add('strawberry', [
    '............',
    '....kkkkk...',
    '...kGGHGGk..',
    '..kkrrrrrkk.',
    '.krwrrrrrrrk',
    '.krrrwrrwrRk',
    '..krrrrrrRk.',
    '..krwrrwrRk.',
    '...krrrrRk..',
    '....krrRk...',
    '.....kkk....',
    '............',
])
add('blueberries', [
    '............',
    '............',
    '...kkk......',
    '..knunk.kkk.',
    '..knnnkknunk',
    '...kkkknnnnk',
    '..kkk..kkkk.',
    '.knunk.kkk..',
    '.knnnkknunk.',
    '..kkk.knnnk.',
    '.......kkk..',
    '............',
])
add('raspberries', [
    '............',
    '............',
    '....kkkk....',
    '...krprpk...',
    '..kprprprk..',
    '..krprprPk..',
    '..kprprPRk..',
    '...kRPRRk...',
    '....kkkk....',
    '............',
    '............',
    '............',
])
add('blackberries', [r.replace('r', 'V').replace('p', 'v').replace('P', 'V').replace('R', 'M') for r in ART['raspberries']])
add('cherries', [
    '.......kk...',
    '......kHk...',
    '.....kHk....',
    '....kk.k....',
    '...k...k....',
    '..k.....k...',
    '.kkk...kkk..',
    'krwrk.krwrk.',
    'krrRk.krrRk.',
    '.kkk...kkk..',
    '............',
    '............',
])
add('pineapple', [
    '....k..k....',
    '...kGkkGk...',
    '....kGGk....',
    '...kkHHkk...',
    '..kyYyYyYk..',
    '..kYyYyYyk..',
    '..kyYyYyYk..',
    '..kYyYyYyk..',
    '..kyYyYyYk..',
    '..kYyYyYyk..',
    '...kkkkkk...',
    '............',
])
add('watermelon', [
    '............',
    '............',
    '............',
    'kkkkkkkkkkkk',
    'krrMrrrMrrrk',
    '.krrrrMrrrk.',
    '..krMrrrrk..',
    '...kwwwwk...'[:12],
    '....kGGk....',
    '.....kk.....',
    '............',
    '............',
])
add('cantaloupe', [r.replace('r', 'o').replace('M', 'O').replace('w', 'c').replace('G', 'T') for r in ART['watermelon']])
add('honeydew', [r.replace('r', 'l').replace('M', 'G').replace('w', 'c').replace('G', 'H') for r in ART['watermelon']])
add('papaya', [r.replace('r', 'o').replace('M', 'M').replace('w', 'o').replace('G', 'y') for r in ART['watermelon']])
add('pomegranate', [
    '.....kkk....',
    '....krRrk...',
    '...kkkkkkk..',
    '..krrrrrrRk.',
    '.krwrrrrrrRk',
    '.krrrrrrrrRk',
    '.krrrrrrrRRk',
    '.krrrrrrrRRk',
    '..krrrrrRRk.',
    '...kkkkkkk..',
    '............',
    '............',
])
add('dates', [
    '............',
    '............',
    '...kkk......',
    '..kmbmk.....',
    '.kmbMMk.kkk.',
    '.kMMMk.kmbmk',
    '..kkk.kmbMMk',
    '......kMMMk.',
    '.......kkk..',
    '............',
    '............',
    '............',
])
add('broccoli', [
    '............',
    '...kkkkkk...',
    '..kGlGGlGk..',
    '.kGGHGlGHGk.',
    '.kGlGGHGGlk.',
    '.kHGGlGGHGk.',
    '..kkHkkHkk..',
    '....klGk....',
    '....klGk....',
    '....klGk....',
    '....kkkk....',
    '............',
])
add('cauliflower', [r.replace('G', 'w').replace('l', 'c').replace('H', 'g').replace('klGk', 'kGHk') for r in ART['broccoli']])
add('brussels', [
    '............',
    '............',
    '..kkk..kkk..',
    '.kGlGk.klGHk'[:12],
    '.kHGlkkGlGHk'[:12],
    '.kGHGkkHGlGk'[:12],
    '..kkk..kkk..',
    '....kkk.....',
    '...kGlGk....',
    '...kHGHk....',
    '....kkk.....',
    '............',
])
add('green_beans', [
    '............',
    '.k...k...k..',
    'kGk.kGk.kGk.',
    'kGk.kGk.kGk.',
    '.kGk.kGk.kGk',
    '.kGk.kGk.kGk',
    '.kHk.kHk.kHk',
    'kGk.kGk.kGk.',
    'kGk.kGk.kGk.',
    'kHk.kHk.kHk.',
    '.k...k...k..',
    '............',
])
add('asparagus', [
    '..k...k...k.',
    '.kHk.kHk.kHk',
    '.kGk.kGk.kGk',
    '.klk.klk.klk',
    '.kGk.kGk.kGk',
    '.klk.klk.klk',
    '.kGk.kGk.kGk',
    '.klk.klk.klk',
    '.kGk.kGk.kGk',
    '.klk.klk.klk',
    '.kkk.kkk.kkk',
    '............',
])
add('celery', swap(ART['asparagus'], 'HGl', 'Gll'))
add('corn', [
    '.........kk.',
    '........kGk.',
    '......kkGk..',
    '.....kyGGk..',
    '....kyaYGk..',
    '...kyYyGk...',
    '..kyaYyGk...',
    '..kYyYGk....',
    '.kyYyGk.....',
    '.kYyGk......',
    'kGGkk.......',
    'kkk.........',
])
add('carrot', [
    '.........k.k',
    '........kGkG'[:11] + 'k',
    '.......kGGk.',
    '......kkkk..',
    '.....kooOk..',
    '....kooOk...',
    '....koOOk...',
    '...kooOk....',
    '...koOk.....',
    '..kOOk......',
    '..kOk.......',
    '..kk........',
])
add('baby_carrots', [
    '............',
    '............',
    '.kkkkk......',
    'koooOOk.....',
    '.kkkkkkkkk..',
    '...kooooOOk.',
    '...kkkkkkk..',
    '.kkkkkk.....',
    'kooooOOk....',
    '.kkkkkk.....',
    '............',
    '............',
])
add('leafy', [
    '............',
    '.....kkk....',
    '...kkGlGk...',
    '..kGGlGGGk..',
    '.kGGGlGGHk..',
    '.kGHGlGHGk..',
    'kGGGGlGGHk..',
    'kGHGGlGGk...',
    '.kGGGlGk....',
    '..kkklk.....',
    '....klk.....',
    '.....k......',
])
add('kale', [r.replace('G', 'H').replace('l', 'G').replace('H', 'D') if False else r.replace('G', 'H').replace('l', 'l') for r in ART['leafy']])
add('cabbage', [
    '............',
    '............',
    '...kkkkkk...',
    '..klllllGk..',
    '.kllGllGllk.',
    'kllGllllGllk',
    'klGllGlllGlk',
    'kllllGllllGk',
    '.kGlllllGGk.',
    '..kGGGGGGk..',
    '...kkkkkk...',
    '............',
])
add('avocado', [
    '............',
    '.....kkk....',
    '....kHHHk...',
    '...kHlllHk..',
    '...klllllHk.',
    '..kHlllllHk.',
    '..kllbbbllHk'[:12],
    '..klbBBblHk.',
    '..klbBBblHk.',
    '..kHllllHk..',
    '...kHHHHk...',
    '....kkkk....',
])
add('tomato', [
    '............',
    '.....kk.....',
    '....kGGk....',
    '..kkGkkGkk..',
    '.krrkrrkrrk.',
    'krwrrrrrrrRk',
    'krwrrrrrrrRk',
    'krrrrrrrrRRk',
    'krrrrrrrRRRk',
    '.krrrrrRRRk.',
    '..kkkkkkkk..',
    '............',
])
add('cherry_tomatoes', [
    '............',
    '............',
    '...kGk......',
    '..kkkkk.....',
    '.krwrrRk....',
    '.krrrrRk....',
    '.kRrrRRk.kGk',
    '..kkkkkkkkkk',
    '.......krwrRk'[:12],
    '.......krrRRk'[:12],
    '........kkkk',
    '............',
])
add('bell_pepper', [
    '.....kk.....',
    '.....kGk....',
    '...kkkGkkk..',
    '..krrkkkrrk.',
    '.krwrrrrrrRk',
    '.krwrrrrrrRk',
    '.krrrrrrrrRk',
    '.krrrrrrrRRk',
    '.krrRrrrRRRk',
    '..kRk.kRRk..',
    '...k...kk...',
    '............',
])
add('cucumber', [
    '............',
    '..........kk',
    '........kkGk',
    '......kkGlHk',
    '.....kGlGHk.',
    '....kGlGHk..',
    '...kGlGHk...',
    '..kGlGHk....',
    '.kGlGHk.....',
    'kGGHHk......',
    'kkkkk.......',
    '............',
])
add('zucchini', swap(ART['cucumber'], 'GlH', 'HGD'))
add('pickle', swap(ART['cucumber'], 'GlH', 'lyG'))
add('onion', [
    '......k.....',
    '.....kGk....',
    '.....kgk....',
    '...kkvVkk...',
    '..kvvvvVVk..',
    '.kvpvvvvVVk.',
    '.kvpvvvvVVk.',
    '.kvvvvvVVVk.',
    '..kvvvVVVk..',
    '...kkkkkk...',
    '....k..k....',
    '............',
])
add('mushroom', [
    '............',
    '............',
    '...kkkkkk...',
    '..kbtbbtbk..',
    '.kbbbbbbbbk.',
    'kbtbbbbbtbbk',
    'kkkkkkkkkkkk',
    '...kcccck...',
    '...kcccgk...',
    '...kcccgk...',
    '...kkkkkk...',
    '............',
])
add('squash', [
    '.....kk.....',
    '.....kGk....',
    '....kkkk....',
    '....kyok....',
    '....kyok....',
    '...kyoooOk..'[:12],
    '..kyooooOk..',
    '..koooooOk..',
    '..koooooOk..',
    '...kOOOOk...',
    '....kkkk....',
    '............',
])
add('beet', [
    '..kk...kk...',
    '..kGk.kGk...',
    '...kGkGk....',
    '....kGk.....',
    '...kkkkk....',
    '..kvRvvvk...',
    '.kvRvvvVVk..',
    '.kvvvvvVVk..',
    '..kvvvVVk...',
    '...kVVVk....',
    '....kVk.....',
    '.....k......',
])
add('olive', [
    '............',
    '............',
    '...kkkk.....',
    '..kHGGHk....',
    '.kHlGGGHk...',
    '.kGGkkGHk...',
    '.kHGkkGHkkk.',
    '..kHGGHkGGHk',
    '...kkkkHlGGk'[:12],
    '.......kHGHk',
    '........kkk.',
    '............',
])
add('almond', [
    '............',
    '............',
    '.....kk.....',
    '....kTtk....',
    '...kTttbk...',
    '..kTtttbbk..',
    '..kTttbbbk..',
    '..ktttbbbk..',
    '...ktbbbbk..',
    '....kbbbk...',
    '.....kkk....',
    '............',
])
add('peanut', [
    '............',
    '............',
    '.....kkk....',
    '....kTTTk...',
    '...kTtTtTk..',
    '...kTTtTTk..',
    '....kTtTk...',
    '...kTTtTTk..',
    '...kTtTtTk..',
    '....kTTTk...',
    '.....kkk....',
    '............',
])
add('cashew', [
    '............',
    '............',
    '....kkkk....',
    '...kcTTTk...',
    '..kcTkkTTk..',
    '..kTk..kTk..',
    '..kTk.......',
    '..kTTk..kk..',
    '...kTTkkTk..',
    '....kTTTk...',
    '.....kkk....',
    '............',
])
add('walnut', [
    '............',
    '............',
    '...kkkkkk...',
    '..ktbtbtbk..',
    '.ktbBtbBtbk.',
    '.kbtbkkbtbk.',
    '.ktbBkkBtbk.',
    '.kbtbtbtbtk.',
    '..kbtbtbtk..',
    '...kkkkkk...',
    '............',
    '............',
])
add('chocolate_chunk', [
    '............',
    '............',
    '..kkkkkkkk..',
    '.kmMmMmMmMk.',
    '.kMmMmMmMmk.',
    '.kmMmMmMmMk.',
    '.kMmMmMmMmk.',
    '..kkkkkkkk..',
    '............',
    '............',
    '............',
    '............',
])
add('protein_bar_bite', [
    '............',
    '............',
    '..kkkkkkkk..',
    '.kmmmmmmmmk.',
    '.kmMmmMmmMk.',
    '.kTTTTTTTTk.',
    '.kTtTTtTTtk.',
    '.kkkkkkkkkk.',
    '............',
    '............',
    '............',
    '............',
])
add('milkshake', [
    '.........kk.',
    '........kk..',
    '...kkkkkkk..',
    '..kwwwwwwwk.',
    '.kwwwwwwwwwk',
    '.kkkkkkkkkkk',
    '..kccwccck..',
    '..kccwccck..',
    '...kcwcck...',
    '....kddk....',
    '...kddddk...',
    '...kkkkkk...',
])
add('milkshake_choc', [r.replace('c', 'm') for r in ART['milkshake']])
add('milkshake_cookie', [
    '.........kk.',
    '........kk..',
    '...kkkkkkk..',
    '..kwwMwwwwk.',
    '.kwwwwwMwwwk',
    '.kkkkkkkkkkk',
    '..kcMwcMck..',
    '..kccwMcck..',
    '...kMwcck...',
    '....kddk....',
    '...kddddk...',
    '...kkkkkk...',
])
add('string_cheese', [
    '............',
    '........kk..',
    '.......kwwk.',
    '......kwwgk.',
    '.....kwwgk..',
    '....kwwgk...',
    '...kwwgk....',
    '..kwwgk.....',
    '.krwgk......',
    '.krrk.......',
    '..kk........',
    '............',
])
add('babybel', [
    '............',
    '............',
    '.....kk.....',
    '...kkrrkk...',
    '..krrrrrrk..',
    '.krwrrrrrrk.',
    '.kRRRRRRRRk.',
    '.kRRRRRRRRk.',
    '..kkkkkkkk..',
    '............',
    '............',
    '............',
])
add('cheese_slice', [
    '............',
    '.kkkkkkkkkk.',
    '.kooooooook.',
    '.kooooooook.',
    '.kooooooook.',
    '.kooooooook.',
    '.kooooooook.',
    '.kooooooook.',
    '.koooooookk.',
    '.kOOOOOOkok.',
    '.kkkkkkkkk..',
    '............',
])
add('shredded_cheese', [
    '............',
    '............',
    '.....k......',
    '...k.kyk.k..',
    '..kyk.ky.kok'[:12],
    '..kok.kyk.k.',
    '.kyk.kok.ky.'[:12],
    '..k.kyk.kok.',
    '.kggggggggk.',
    '..kkkkkkkk..',
    '............',
    '............',
])
add('ricotta', [r for r in ART['cottage']])
add('protein_cookie', [r.replace('m', 'm').replace('T', 'o').replace('t', 'O') for r in ART['cookie']])
add('chips_ahoy', ART['cookie'])
add('pizza_rolls', [
    '............',
    '............',
    '..kkkk.kkkk.',
    '.kTtTTkTTtTk',
    '.ktrtTkTrtTk'[:12],
    '..kkkk.kkkk.',
    '.kkkk.kkkk..',
    'kTTtTkTtTTk.',
    'kTrtTkTtrTk.',
    '.kkkk.kkkk..',
    '............',
    '............',
])
add('bagel_bites', [
    '............',
    '............',
    '..kkk..kkk..',
    '.kyrYk.kyrYk',
    '.kTkTk.kTkTk'[:12],
    '..kkk..kkk..',
    '.....kkk....',
    '....kyrYk...',
    '....kTkTk...',
    '.....kkk....',
    '............',
    '............',
])
add('hot_pocket', [
    '............',
    '............',
    '..kkkkkkkk..',
    '.kTTcTTcTTk.',
    'kTtTTTtTTTtk',
    'kTTTtTTTtTTk',
    'kTtTTTtTTTtk',
    'kttttttttttk',
    '.kkkkkkkkkk.',
    '............',
    '............',
    '............',
])
add('taquitos', [
    '............',
    '............',
    'kkkkkkkkkk..',
    'koooooooOkk.',
    'kkkkkkkkkkok'[:12],
    '.kkkkkkkkkk.',
    '.koooooooOkk',
    '.kkkkkkkkkok',
    '..kkkkkkkkk.',
    '..koooooooOk',
    '..kkkkkkkkk.',
    '............',
])
add('pot_roast', [
    '............',
    '............',
    '............',
    '..kkk.kkkk..',
    '.kbBbkkooOk.',
    'kbBbBbkwwck.'[:12],
    'kBbBbkkoOok.'[:12],
    'kbbBbkGlGkk.'[:12],
    'kggggggggggk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('chicken_rice', [
    '............',
    '............',
    '............',
    '.kkkk.kkkkk.',
    'kTbTTkkwcwck',
    'kTTbTkkcwwwk',
    'kbTTbkGlGlGk',
    'kTTTTkkGlGlk',
    'kggggggggggk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('salmon_plate', [
    '............',
    '............',
    '............',
    '.kkkkk.kkkk.',
    'kPpPpPkkwcwk',
    'kpPpPpkkcwwk',
    'kPPPPPkGlGlk',
    '.kkkkkkkGlGk',
    'kggggggggggk',
    '.kkkkkkkkkk.',
    '............',
    '............',
])
add('stirfry', [
    '............',
    '............',
    '............',
    '..kkkkkkkk..',
    '.kGbrTGbyGk.',
    'kbGTrbGTbrGk',
    'kDDDDDDDDDDk',
    '.kDDDDDDDDkk',
    '..kkkkkkkk.k',
    '............',
    '............',
    '............',
])

# ---------------------------------------------------------------- late additions
T('tortilla', DISC, _1='c', _2='T')
T('tortilla_corn', DISC, _1='y', _2='O')
T('tortilla_wheat', DISC, _1='T', _2='t')
T('powder_white', TUB, _1='w', _2='g', _3='n', _4='u')
T('flax', BOWL, _1='t', _2='b', _3='O', _4='w', _5='g')
T('beef_sandwich', BURGER, _1='R', _2='P', _3='p')
T('onion_rings', DONUT, _1='o', _2='O', _3='a')
add('naan', [
    '............',
    '............',
    '..kkkkkk....',
    '.kcTcccTkk..',
    'kccctcccTck.',
    'kcTcccctcck.',
    'kccctccccTck',
    '.kTcccTcccck',
    '..kkctcccTk.',
    '....kkkkkk..',
    '............',
    '............',
])
add('honey_bun', [
    '............',
    '............',
    '...kkkkkk...',
    '..kTTTTTTk..',
    '.kTtttttTtk.',
    'kTtTTTTtTTtk',
    'kTtTttTtTTtk',
    'kTtTTtTTTttk',
    '.kTttttttTk.',
    '..kttttttk..',
    '...kkkkkk...',
    '............',
])

for k in list(ART):
    assert len(ART[k]) == N and all(len(r) == N for r in ART[k]), k


def write_js(path):
    lines = [
        '// Generated by tools/foodicons.py - original 12x12 pixel food icons. Edit the Python, not this file.',
        '// Each icon is 144 characters, row by row; each character is a palette color, "." is transparent.',
        'export const FOOD_PAL = {',
    ]
    lines += [f"  {k}: '{v}'," for k, v in PAL.items()]
    lines.append('};')
    lines.append('export const FOOD_ART = {')
    for k in sorted(ART):
        lines.append(f"  {k}: '{''.join(ART[k])}',")
    lines.append('};')
    with open(path, 'w') as f:
        f.write('\n'.join(lines) + '\n')


def preview(path, scale=4):
    from PIL import Image, ImageDraw
    keys = sorted(ART)
    cols = 16
    cell = N * scale + 8
    rows = (len(keys) + cols - 1) // cols
    im = Image.new('RGB', (cols * cell, rows * (cell + 12)), (27, 18, 12))
    d = ImageDraw.Draw(im)
    for i, k in enumerate(keys):
        cx, cy = (i % cols) * cell + 4, (i // cols) * (cell + 12) + 4
        for y, r in enumerate(ART[k]):
            for x, ch in enumerate(r):
                if ch == '.':
                    continue
                h = PAL[ch]
                d.rectangle([cx + x * scale, cy + y * scale, cx + x * scale + scale - 1, cy + y * scale + scale - 1],
                            fill=tuple(int(h[j:j + 2], 16) for j in (1, 3, 5)))
        d.text((cx, cy + N * scale + 1), k[:9], fill=(200, 170, 120))
    im.save(path)


if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__))
    write_js(os.path.join(here, '..', 'js', 'foodart.js'))
    print(len(ART), 'icons')
    if len(sys.argv) > 1:
        preview(sys.argv[1])
