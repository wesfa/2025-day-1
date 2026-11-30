"""Seasons for the City (live sky) scene. Run from the repo root:
    python3 tools/city_season.py

Like city_anim.py, nothing here changes the scene itself; it adds pieces drawn from the same role maps and seeds:
  <layer>-gd-<look>-<phase>  roof gardens: small trees on some of the flat roofs and decks of the near and mid
                         layers, in five looks - spring (green, pink blossom), summer (deep green), autumn (gold /
                         orange / red), winter (bare) and snow (bare, snow along the twigs)
  <layer>-sn-<phase>     snow lying on every roof, deck and ledge of the far / mid / near / side layers
The app (js/sky.js) picks the season from the date and hemisphere and uses the temperature for snow.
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
    4: ['...###...', '.#######.', '#########', '#########', '.#######.', '..#####..'],
}
BARE = {
    2: ['#.#.#', '.###.', '..#..', '.....'],
    3: ['#..#..#', '.#.#.#.', '..###..', '...#...', '.......'],
    4: ['#...#...#', '.#..#..#.', '..#.#.#..', '...###...', '....#....', '.........'],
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


def vine_spots(R, seed, share):
    """Undersides of ledges, balconies and eaves with open air below: places for plants to hang down."""
    spots = []
    hard = lambda r: r in ('b', 'e', 's', 'r1', 'r2', 're')
    for y in range(6, R.H - 8):
        for x in range(R.W):
            if hard(R.get(x, y)) and all(R.get(x, y + k) is None for k in (1, 2, 3)) and sk.hsh(x // 2, y, seed) < share:
                spots.append((x, y, 2 + int(sk.hsh(x, y, seed + 1) * 4)))
    return spots


def garden(R, spots, look, phase, depth, vines=()):
    img = Image.new('RGBA', (R.W, R.H), (0, 0, 0, 0))
    px = img.load()
    haze = sk.DEPTH[depth][0] * 0.9
    for (x, y, n) in vines:  # plants trailing down from ledges and balconies (bare twigs in winter)
        if look in ('winter', 'snow'):
            n = min(n, 2)
        for i in range(1, n + 1):
            if look in ('winter', 'snow'):
                c = sk.mix(lit(TWIG, phase), sk.BASE[phase]['hz'], haze)
            else:
                c = leaf_col(look, 1 if i < n else 2, x, y + i, phase, haze)
            px[x % R.W, y + i] = HEX(c) + (255,)
            if i == 1 and look not in ('winter', 'snow'):
                px[(x + 1) % R.W, y + 1] = HEX(leaf_col(look, 0, x + 1, y, phase, haze)) + (255,)
    for (cx, y, r) in spots:
        # the canopy must stay in front of open sky or its own building, never inside a sign
        put_tree(px, cx, y, r, look, phase, haze, trunk=1 if r == 2 else 2)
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
            if r is None or sk.is_neon(r) or r in ('k', 'd', 'lan') or R.get(x, y - 1) is not None:
                continue
            # only on surfaces at least 2 px wide (not antenna tips or single pixels)
            flat = lambda xx: R.get(xx, y) not in (None, 'k', 'd', 'lan') and not sk.is_neon(R.get(xx, y)) and R.get(xx, y - 1) is None
            if not (flat(x - 1) or flat(x + 1)):
                continue
            px[x, y] = c + (255,)
            if sk.hsh(x, y, 31) > 0.55 and y + 1 < R.H and R.get(x, y + 1) is not None:
                px[x, y + 1] = c2 + (255,)  # a little drift on the thicker ledges
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    layers = {'far': sk.layer(224, 170, seed=5, kind='far'), 'mid': sk.layer(256, 150, seed=21, kind='mid'),
              'near': sk.layer(320, 150, seed=42, kind='near'), 'side': sk.side_structure()}
    spots = {'near': garden_spots(layers['near'], 61, 6, 0.6, (2, 3, 3, 4), 22),
             'mid': garden_spots(layers['mid'], 62, 5, 0.5, (2, 3), 18)}
    vines = {'near': vine_spots(layers['near'], 63, 0.16), 'mid': vine_spots(layers['mid'], 64, 0.1)}
    for p in ca.PHASES:
        for look in LOOKS:
            for name in ('near', 'mid'):
                garden(layers[name], spots[name], look, p, name, vines[name]).save(os.path.join(OUT, f'{name}-gd-{look}-{p}.png'))
        for name, R in layers.items():
            snow_overlay(R, p, name).save(os.path.join(OUT, f'{name}-sn-{p}.png'))


if __name__ == '__main__':
    main()
