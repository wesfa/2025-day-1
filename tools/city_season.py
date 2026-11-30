"""Seasons for the City (live sky) scene. Run from the repo root:
    python3 tools/city_season.py

Like city_anim.py, nothing here changes the scene itself; it adds pieces drawn from the same role maps and seeds:
  <layer>-gd-<look>-<phase>  roof gardens: small trees on some of the flat roofs and decks of the near and mid
                         layers, in five looks - spring (green, pink blossom), summer (deep green), autumn (gold /
                         orange / red), winter (bare) and snow (bare, snow along the twigs)
  tree-<look>-<phase>    the tree in a planter on the dock (its leaves / blossom fall in the app, nowhere else)
  <layer>-sn-<phase>     snow lying on every roof, deck and ledge of the far / mid / near / side layers
  fireflies-a, -b        summer fireflies around the dock tree (two blink groups)
The app (js/sky.js) picks the season from the date and hemisphere and uses the temperature for snow and fireflies.
"""
import math
import os
import random
import sys
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import skyline as sk  # noqa: E402
import city_art as ca  # noqa: E402

HEX = sk.HEX
OUT = os.path.join(os.path.dirname(__file__), '..', 'art', 'city')

# canopy light / mid / shade, plus an accent (blossom, gold) - in daylight; other times of day are mixed from these
TREE = {
    'spring': ('#a6d672', '#6fae4e', '#3f7a3c', '#f6b8cc'),
    'summer': ('#78b850', '#448c3c', '#265c2e', '#5a9c44'),
    'autumn': ('#f4b63c', '#e0702c', '#a63e2a', '#ffd860'),
}
TRUNK, TWIG, GROUND, SNOW = '#4a3a30', '#5e4c42', '#262620', '#eef3f8'
# how each time of day lights the trees: (colour to mix toward, amount)
LIGHT = {'day': (None, 0), 'golden': ('#ff9a50', 0.22), 'dawn': ('#2a1830', 0.5), 'dusk': ('#120a06', 0.62), 'night': ('#07080d', 0.8)}
SNOW_LIGHT = {'day': ('#ffffff', 0), 'golden': ('#ffc890', 0.25), 'dawn': ('#c08098', 0.35), 'dusk': ('#6a4a3a', 0.55), 'night': ('#2c3350', 0.62)}


def lit(c, phase):
    to, k = LIGHT[phase]
    return c if not to else sk.mix(c, to, k)


def snow_col(phase, haze=0.0):
    to, k = SNOW_LIGHT[phase]
    c = sk.mix(SNOW, to, k) if k else SNOW
    return sk.mix(c, sk.BASE[phase]['hz'], haze) if haze else c


# ---------------------------------------------------------------- trees
# Small canopies drawn from fixed shapes (so they stay crisp), lit from the upper left
SMALL = {
    2: ['.###.', '#####', '#####', '.###.'],
    3: ['..###..', '.#####.', '#######', '#######', '.#####.'],
}
BARE = {
    2: ['#.#.#', '.###.', '..#..', '.....'],
    3: ['#..#..#', '.#.#.#.', '..###..', '...#...', '.......'],
}
LOOKS = ('spring', 'summer', 'autumn', 'winter', 'snow')


def leaf_col(look, tone, x, y, phase, haze=0.0):
    """Colour of one canopy pixel: tone 0 light / 1 mid / 2 shade; a few accent pixels (blossom, gold)."""
    pal = TREE[look]
    k = tone
    if look in ('spring', 'autumn') and sk.hsh(x // 2, y, 41) > 0.8 and tone < 2:
        k = 3
    c = lit(pal[k], phase)
    return sk.mix(c, sk.BASE[phase]['hz'], haze) if haze else c


def put_tree(px, cx, ground, r, look, phase, haze=0.0, trunk=1):
    """One small tree standing on a roof at (cx, ground): trunk, then a canopy (or bare branches in winter)."""
    shape = (BARE if look in ('winter', 'snow') else SMALL)[r]
    h, w = len(shape), len(shape[0])
    x0, y0 = cx - w // 2, ground - trunk - h
    tc = HEX(sk.mix(lit(TRUNK, phase), sk.BASE[phase]['hz'], haze)) + (255,)
    for i in range(trunk):
        px[cx, ground - 1 - i] = tc
    for ry, row in enumerate(shape):
        for rx, ch in enumerate(row):
            if ch != '#':
                continue
            x, y = x0 + rx, y0 + ry
            if look in ('winter', 'snow'):
                top = ry == 0 or shape[ry - 1][rx] != '#'
                c = snow_col(phase, haze) if look == 'snow' and top else sk.mix(lit(TWIG, phase), sk.BASE[phase]['hz'], haze)
            else:
                v = -(rx - w / 2 + 0.5) / w * 1.2 - (ry - h / 2 + 0.5) / h * 1.4
                c = leaf_col(look, 0 if v > 0.3 else 2 if v < -0.35 else 1, x, y, phase, haze)
            px[x, y] = HEX(c) + (255,)


def garden_spots(R, seed, min_run, share, sizes, most):
    """Flat roofs and decks wide enough for a tree; some of them get one or two (seeded, so it never changes)."""
    rnd = random.Random(seed)
    solid = lambda x, y: R.get(x, y) in ('b', 'e', 's')
    spots = []
    for y in range(8, R.H - 6):
        x = 0
        while x < R.W:
            if not (solid(x, y) and R.get(x, y - 1) is None):
                x += 1
                continue
            x1 = x
            while x1 < R.W and solid(x1, y) and R.get(x1, y - 1) is None:
                x1 += 1
            if x1 - x >= min_run and rnd.random() < share:
                n = 1 if x1 - x < min_run * 2 else rnd.randint(1, 2)
                for i in range(n):
                    r = rnd.choice(sizes)
                    cx = x + r + 1 + int((x1 - x - 2 * r - 2) * (i + 0.5) / n)
                    spots.append((cx, y, r))
            x = x1
    rnd.shuffle(spots)
    return spots[:most]


def garden(R, spots, look, phase, depth):
    img = Image.new('RGBA', (R.W, R.H), (0, 0, 0, 0))
    px = img.load()
    haze = sk.DEPTH[depth][0] * 0.9
    for (cx, y, r) in spots:
        # the canopy must stay in front of open sky or its own building, never inside a sign
        put_tree(px, cx, y, r, look, phase, haze, trunk=1 if r == 2 else 2)
    return img


def dock_tree(look, phase, W=44, H=62):
    """The tree on the dock: a planter, a leaning trunk that forks, and a canopy of a few big rounded masses
    (or the bare branches in winter, with snow along their tops when it's snowy)."""
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = img.load()
    put = lambda x, y, c: px.__setitem__((x, y), HEX(c) + (255,)) if 0 <= x < W and 0 <= y < H else None
    bark, bark2 = lit(TRUNK, phase), lit('#36291f', phase)
    # planter box on the deck
    for x in range(14, 32):
        for y in range(H - 6, H):
            put(x, y, lit('#2e2a26', phase) if y > H - 6 else lit('#4a4440', phase))
    # trunk (leaning a little left) and branches, as lines of bark
    def line(x0, y0, x1, y1, w=1):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(n + 1):
            x, y = round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n)
            for k in range(w):
                put(x + k, y, bark if k == 0 else bark2)
    line(23, H - 6, 21, 34, 3)
    branches = [(21, 34, 12, 20, 2), (22, 34, 30, 16, 2), (21, 30, 20, 12, 1), (13, 22, 6, 16, 1), (29, 18, 37, 12, 1),
                (20, 14, 16, 8, 1), (12, 20, 10, 12, 1), (30, 17, 34, 22, 1)]
    for b in branches:
        line(*b)
    if look in ('winter', 'snow'):
        for (x0, y0, x1, y1, w) in branches:  # twigs off every branch end
            for dx, dy in ((-2, -2), (2, -2), (0, -3)):
                line(x1, y1, x1 + dx, y1 + dy)
        if look == 'snow':
            for y in range(1, H - 6):
                for x in range(W):
                    if px[x, y][3] and not px[x, y - 1][3] and sk.hsh(x, y, 43) < 0.85:
                        put(x, y - 1, snow_col(phase))
        return img
    # canopy: overlapping round masses, each lit from the upper left; crisp 3-tone banding
    masses = [(14, 19, 10), (26, 13, 11), (36, 21, 9), (22, 26, 8), (8, 27, 6)]
    pal = TREE[look]
    for y in range(H - 8):
        for x in range(W):
            best = None
            for (mx, my, r) in masses:
                d = math.hypot(x - mx, (y - my) * 1.1)
                if d <= r - (1 if sk.hsh(x, y, 44) > 0.8 and d > r - 1.5 else 0):
                    q = (d / r, mx, my, r)
                    best = q if best is None or q[0] < best[0] else best
            if not best:
                continue
            _, mx, my, r = best
            v = -(x - mx) / r * 0.7 - (y - my) / r * 0.9
            tone = 0 if v > 0.45 else 1 if v > -0.25 else 2
            if look in ('spring', 'autumn') and tone < 2 and sk.hsh(x // 2, y // 2, 45) > 0.78:
                tone = 3
            put(x, y, lit(pal[tone], phase))
    # a few gaps where branches show through
    for (x, y) in ((17, 24), (18, 24), (29, 19), (24, 30)):
        put(x, y, bark2)
    return img


# ---------------------------------------------------------------- snow on the city
def snow_overlay(R, phase, depth):
    """Snow on every surface that faces the sky: roof tops, decks, ledges, platform edges."""
    img = Image.new('RGBA', (R.W, R.H), (0, 0, 0, 0))
    px = img.load()
    haze = sk.DEPTH[depth][0] * 0.8
    c, c2 = HEX(snow_col(phase, haze)), HEX(sk.mix(snow_col(phase, haze), sk.BASE[phase]['hz'], 0.25))
    for y in range(1, R.H):
        for x in range(R.W):
            r = R.get(x, y)
            if r is None or r in ('nf', 'ng', 'k', 'd') or R.get(x, y - 1) is not None:
                continue
            # only on surfaces at least 2 px wide (not antenna tips or single pixels)
            flat = lambda xx: R.get(xx, y) not in (None, 'nf', 'ng', 'k', 'd') and R.get(xx, y - 1) is None
            if not (flat(x - 1) or flat(x + 1)):
                continue
            px[x, y] = c + (255,)
            if sk.hsh(x, y, 31) > 0.55 and y + 1 < R.H and R.get(x, y + 1) is not None:
                px[x, y + 1] = c2 + (255,)  # a little drift on the thicker ledges
    return img


# ---------------------------------------------------------------- fireflies
def fireflies(seed, W=128, H=70, n=9):
    rnd = random.Random(seed)
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = img.load()
    for _ in range(n):
        x, y = rnd.randrange(1, W - 1), rnd.randrange(int(H * 0.25), H - 2)
        px[x, y] = HEX('#f4ff9a') + (255,)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            px[x + dx, y + dy] = HEX('#c8e060') + (110,)
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    layers = {'far': sk.layer(224, 170, seed=5, kind='far'), 'mid': sk.layer(256, 150, seed=21, kind='mid'),
              'near': sk.layer(320, 150, seed=42, kind='near'), 'side': sk.side_structure()}
    spots = {'near': garden_spots(layers['near'], 61, 7, 0.5, (2, 3, 3), 16),
             'mid': garden_spots(layers['mid'], 62, 6, 0.4, (2,), 14)}
    for p in ca.PHASES:
        for look in LOOKS:
            for name in ('near', 'mid'):
                garden(layers[name], spots[name], look, p, name).save(os.path.join(OUT, f'{name}-gd-{look}-{p}.png'))
            dock_tree(look, p).save(os.path.join(OUT, f'tree-{look}-{p}.png'))
        for name, R in layers.items():
            snow_overlay(R, p, name).save(os.path.join(OUT, f'{name}-sn-{p}.png'))
    fireflies(55).save(os.path.join(OUT, 'fireflies-a.png'))
    fireflies(56).save(os.path.join(OUT, 'fireflies-b.png'))


if __name__ == '__main__':
    main()
