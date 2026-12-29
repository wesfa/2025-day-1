"""City pieces you build with weekly quests (js/quests.js). Run from the repo root:
    python3 tools/city_pieces.py

Each piece is drawn once from roles and lit five ways (pc-<name>-<phase>.png), the same way the season art is:
  d  dark frame / shadow side      m  body (painted, daylight colour)    l  lit edge (catches the light)
  c  coloured paint (red / amber)  w  window or lamp: dark by day, glows after dark
  r  red warning light (always on, brighter at night)                    k  rock / ground
Far pieces get some of the time of day's haze so they sit back in the scene.
Fireworks are their own sprite strips (fw-a.png, fw-b.png): four burst frames and a blank one.
"""
import math
import os
import sys
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import skyline as sk  # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), '..', 'art', 'city')
PHASES = ('dawn', 'day', 'golden', 'dusk', 'night')
LIGHT = {'day': (None, 0), 'golden': ('#ff9a50', 0.22), 'dawn': ('#2a1830', 0.5), 'dusk': ('#120a06', 0.62), 'night': ('#07080d', 0.8)}
WIN = {'day': '#3c4858', 'golden': '#5a4a3c', 'dawn': '#ffb070', 'dusk': '#ffc870', 'night': '#ffd27a'}
RED = {'day': '#c8382c', 'golden': '#e0482c', 'dawn': '#ff5a3a', 'dusk': '#ff5a3a', 'night': '#ff6a48'}


def palette(day, phase, haze):
    """role -> colour for one phase. day: role -> daylight colour."""
    to, k = LIGHT[phase]
    out = {}
    for role, c in day.items():
        v = sk.mix(c, to, k) if to else c
        if haze:
            v = sk.mix(v, sk.BASE[phase]['hz'], haze)
        out[role] = v
    out['w'] = WIN[phase] if phase in ('dawn', 'dusk', 'night') else sk.mix(WIN[phase], sk.BASE[phase]['hz'], haze)
    out['r'] = RED[phase]
    return out


def render(grid, day, name, haze=0.0):
    h = len(grid)
    w = max(len(r) for r in grid)
    for phase in PHASES:
        pal = palette(day, phase, haze)
        im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        px = im.load()
        for y, row in enumerate(grid):
            for x, ch in enumerate(row):
                if ch in pal:
                    px[x, y] = sk.HEX(pal[ch]) + (255,)
        im.save(os.path.join(OUT, f'pc-{name}-{phase}.png'))
    print(name, w, h)


class Canvas:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.g = [['.'] * w for _ in range(h)]

    def put(self, x, y, ch, over=True):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.w and 0 <= y < self.h and (over or self.g[y][x] == '.'):
            self.g[y][x] = ch

    def line(self, x0, y0, x1, y1, ch, over=True):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n + 1):
            t = i / max(1, n)
            self.put(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, ch, over)

    def rect(self, x0, y0, x1, y1, ch):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.put(x, y, ch)

    def rows(self):
        return [''.join(r) for r in self.g]


# ---------------------------------------------------------------- Ferris wheel (far shore)
def wheel():
    """A solid-reading wheel: double rim with a truss between, a heavy A-frame and chunky cars, so it holds up small."""
    c = Canvas(40, 44)
    cx, cy, r = 20, 18, 15
    for dx in (0, 1, 2):   # A-frame legs, 3px thick, with two cross braces
        c.line(cx - 1 + dx, cy, 7 + dx, 42, 'd'); c.line(cx - 1 + dx, cy, 31 + dx, 42, 'd')
    c.line(12, 32, 28, 32, 'd'); c.line(10, 37, 30, 37, 'd')
    for i in range(12):    # spokes to the inner ring
        a = i * math.pi / 6
        c.line(cx, cy, cx + math.cos(a) * (r - 4), cy + math.sin(a) * (r - 4), 'm')
    for i in range(24):    # truss zigzag between the rims
        a0, a1 = i * math.pi / 12, (i + 1) * math.pi / 12
        c.line(cx + math.cos(a0) * (r - 4), cy + math.sin(a0) * (r - 4), cx + math.cos(a1) * (r - 1), cy + math.sin(a1) * (r - 1), 'm')
    for k in range(720):   # rims: outer 2px, inner 1px; lit on the upper left
        a = math.radians(k / 2)
        lit = math.cos(a) < 0.3 and math.sin(a) < 0.35
        for rr in (r, r - 1):
            c.put(cx + math.cos(a) * rr, cy + math.sin(a) * rr, 'l' if lit else 'm')
        c.put(cx + math.cos(a) * (r - 4), cy + math.sin(a) * (r - 4), 'm' if lit else 'd')
    for i in range(12):    # cars: 4x3 blocks hanging under the rim, a lit window after dark
        a = i * math.pi / 6 + math.pi / 12
        x, y = int(round(cx + math.cos(a) * r)), int(round(cy + math.sin(a) * r))
        c.rect(x - 2, y + 1, x + 1, y + 3, 'c' if i % 2 == 0 else 'd')
        c.put(x - 1, y + 2, 'w'); c.put(x, y + 2, 'w')
        c.put(x, y, 'd')
    c.rect(cx - 2, cy - 2, cx + 2, cy + 2, 'd'); c.rect(cx - 1, cy - 1, cx + 1, cy + 1, 'm'); c.put(cx, cy, 'w')
    c.rect(4, 42, 36, 43, 'd'); c.rect(5, 41, 35, 41, 'm')
    render(c.rows(), {'d': '#3c4250', 'm': '#8a93a6', 'l': '#c4ccd8', 'c': '#c85a3c'}, 'wheel', haze=0.08)


# ---------------------------------------------------------------- construction crane (across the bay)
def crane():
    c = Canvas(56, 58)
    tx = 16   # tower: a 3-wide lattice
    for y in range(8, 58):
        c.put(tx, y, 'd'); c.put(tx + 3, y, 'm')
        if y % 4 == 0:
            c.line(tx, y, tx + 3, y + 3, 'm')
    c.rect(tx - 2, 4, tx + 5, 8, 'c')          # cab
    c.put(tx + 3, 6, 'w'); c.put(tx + 4, 6, 'w')
    c.line(tx + 1, 0, tx + 1, 4, 'd')         # mast
    c.line(tx + 1, 0, 54, 4, 'd'); c.line(tx + 1, 0, 2, 4, 'd')   # pendant lines
    for x in range(0, 56):                    # jib + counter-jib
        c.put(x, 4, 'c' if x > tx + 5 else 'm'); c.put(x, 5, 'd')
        if x % 3 == 0 and x > tx + 5:
            c.put(x, 3, 'c')
    c.rect(1, 6, 7, 9, 'd')                   # counterweight
    c.line(42, 6, 42, 30, 'd')                # cable and hook
    c.put(41, 31, 'd'); c.put(43, 31, 'd'); c.put(42, 32, 'd'); c.put(41, 33, 'd')
    c.rect(36, 34, 48, 36, 'c')               # a steel beam on its way up
    c.put(55, 4, 'r'); c.put(tx + 1, 0, 'r')
    render(c.rows(), {'d': '#3a3c44', 'm': '#9aa0aa', 'c': '#e0a23a', 'l': '#ffd27a'}, 'crane', haze=0.22)


# ---------------------------------------------------------------- blimp (drifts across the sky)
def blimp():
    c = Canvas(40, 16)
    cx, cy, rx, ry = 20, 6, 17, 5.5
    for y in range(16):
        for x in range(40):
            v = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if v <= 1:
                c.put(x, y, 'l' if y < cy - 2 else 'd' if y > cy + 2 else 'm')
    for x in range(6, 36):                    # amber band along the side
        if ((x - cx) / rx) ** 2 + (1 / ry) ** 2 <= 1:
            c.put(x, cy + 1, 'c')
    for (x, y) in [(3, 2), (4, 2), (3, 3), (2, 3), (3, 9), (4, 9), (3, 10), (2, 10), (1, 6), (2, 6)]:   # tail fins
        c.put(x, y, 'd')
    c.rect(16, 12, 24, 14, 'd')               # gondola with windows
    for x in (17, 19, 21, 23):
        c.put(x, 13, 'w')
    c.put(38, 6, 'r'); c.put(20, 15, 'r')
    render(c.rows(), {'d': '#8a8478', 'm': '#c8c0b0', 'l': '#ece6d8', 'c': '#d88a34'}, 'blimp')


# ---------------------------------------------------------------- lighthouse on a rock (out in the bay)
def lighthouse():
    c = Canvas(20, 44)
    c.rect(7, 0, 12, 1, 'd'); c.put(9, 0, 'r'); c.put(10, 0, 'r')    # cap
    c.rect(7, 2, 12, 5, 'd'); c.rect(8, 3, 11, 4, 'w')                # lantern room
    c.rect(6, 6, 13, 6, 'd')                                          # gallery
    for y in range(7, 36):                                            # tower, wider at the bottom, in bands
        half = 3 + (y - 7) // 10
        band = 'c' if ((y - 7) // 5) % 2 == 0 else 'm'
        for x in range(10 - half, 10 + half):
            c.put(x, y, 'l' if x < 10 - half + 2 and band == 'm' else band if x < 10 + half - 2 else 'd')
    c.put(9, 15, 'w'); c.put(10, 26, 'w')
    for y in range(36, 44):                                           # rock
        w = 6 + (y - 36)
        for x in range(10 - w, 10 + w):
            c.put(x, y, 'k' if (x + y) % 5 else 'd')
    render(c.rows(), {'d': '#2c2c34', 'm': '#e6e2d8', 'l': '#ffffff', 'c': '#c23c34', 'k': '#4a4640'}, 'lighthouse')
    # the beam: a wedge of light swinging out to the left (shown after dark, blinking)
    W, H = 70, 14
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = im.load()
    for x in range(W):
        spread = 1 + x * 6 // W
        for y in range(H // 2 - spread, H // 2 + spread + 1):
            a = int(150 * (1 - x / W) + 30)
            if (x + y) % 2 == 0 or x < 12:
                px[W - 1 - x, y] = (255, 214, 140, a)
    im.save(os.path.join(OUT, 'pc-beam.png'))


# ---------------------------------------------------------------- night ferry (crosses the bay)
def ferry():
    rows = [
        '..............cc..............',
        '..............dd..............',
        '.........llllllllllll.........',
        '.........mwmwmwmwmwmm.........',
        '.....llllllllllllllllllll.....',
        '.....mwwmwwmwwmwwmwwmwwmm.....',
        '.....mmmmmmmmmmmmmmmmmmmm..r..',
        'dccccccccccccccccccccccccccccd',
        '.dddddddddddddddddddddddddddd.',
        '..dddddddddddddddddddddddddd..',
    ]
    render(rows, {'d': '#1e2a3a', 'm': '#d8d4c8', 'l': '#f4f0e6', 'c': '#b8342c'}, 'ferry')


# ---------------------------------------------------------------- fireworks: four frames and a blank one
def fireworks():
    for name, cols in (('a', ['#ffd27a', '#ff9a3c', '#ff5a6a']), ('b', ['#9ae8ff', '#e8f6ff', '#c890ff'])):
        F = 32
        im = Image.new('RGBA', (F * 5, F), (0, 0, 0, 0))
        px = im.load()
        cx = cy = F // 2

        def dot(f, x, y, c, a=255):
            x, y = int(round(x)), int(round(y))
            if 0 <= x < F and 0 <= y < F:
                px[f * F + x, y] = sk.HEX(c) + (a,)
        for y in range(cy, F, 2):                     # frame 0: the rocket going up
            dot(0, cx, y, cols[1], 160)
        dot(0, cx, cy - 1, cols[0])
        for i in range(8):                            # frame 1: small burst
            a = i * math.pi / 4
            dot(1, cx + math.cos(a) * 4, cy + math.sin(a) * 4, cols[0])
        dot(1, cx, cy, '#ffffff')
        for i in range(16):                           # frame 2: full burst, two rings
            a = i * math.pi / 8
            dot(2, cx + math.cos(a) * 11, cy + math.sin(a) * 11, cols[i % 2])
            dot(2, cx + math.cos(a) * 7, cy + math.sin(a) * 7, cols[2])
        for i in range(16):                           # frame 3: falling sparks
            a = i * math.pi / 8 + 0.2
            dot(3, cx + math.cos(a) * 13, cy + math.sin(a) * 13 + 3, cols[2], 170)
            if i % 2:
                dot(3, cx + math.cos(a) * 9, cy + math.sin(a) * 9 + 4, cols[1], 120)
        im.save(os.path.join(OUT, f'fw-{name}.png'))
    print('fireworks')


if __name__ == '__main__':
    wheel()
    crane()
    blimp()
    lighthouse()
    ferry()
    fireworks()
