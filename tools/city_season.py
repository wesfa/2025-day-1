"""Seasons for the City (live sky) scene. Run from the repo root:
    python3 tools/city_season.py

Like city_anim.py, nothing here changes the scene itself; it adds pieces drawn from the same role maps and seeds:
  trees-<look>-<phase>   a row of trees along the waterfront: spring (green, pink blossom), summer (deep green),
                         autumn (gold / orange / red), winter (bare branches) and snow (bare branches under snow)
  <layer>-sn-<phase>     snow lying on every roof, deck and ledge of the far / mid / near / side layers
  leaves, leaves-far     falling autumn leaves (two depths)
  petals, petals-far     drifting spring blossom
  fireflies-a, -b        summer fireflies over the shore (two blink groups)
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


# ---------------------------------------------------------------- shoreline trees
def tree_roles(W=200, H=24, seed=12):
    """Round canopies of different sizes along an embankment, the odd lamp post between them. Roles: c1/c2/c3
    canopy light/mid/shade (lit from the upper left), ca accent spots, t trunk, g ground, p post, l lamp."""
    rnd = random.Random(seed)
    R = sk.Roles(W, H)
    R.rect(0, H - 2, W, 2, 'g')
    x = 2
    while x < W - 4:
        if rnd.random() < 0.12:  # a lamp post on the promenade
            R.rect(x, H - 11, 1, 9, 'p'); R.put(x, H - 12, ('l', 0.0)); R.put(x + 1, H - 12, 'p')
            x += 4
            continue
        r = rnd.randint(4, 8)
        cx, cy = x + r, H - 3 - r + rnd.randint(0, 2)
        R.rect(cx, cy, 1, H - 2 - cy, 't')
        ry = r * 0.85
        for yy in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for xx in range(cx - r - 1, cx + r + 2):
                dx, dy = (xx - cx) / r, (yy - cy) / ry
                d = math.hypot(dx, dy) + (sk.hsh(xx, yy, 21) - 0.5) * 0.25  # lumpy edge
                if d > 1 or yy >= H - 2:
                    continue
                light = -dx * 0.55 - dy * 0.75 + (sk.hsh(xx, yy, 22) - 0.5) * 0.5
                role = 'c1' if light > 0.45 else 'c2' if light > -0.2 else 'c3'
                if sk.hsh(xx, yy, 23) > 0.9:
                    role = 'ca'
                R.put(xx, yy, role)
        x += int(r * rnd.uniform(1.2, 1.9))
    return R


def trees(R, look, phase):
    """Paint the tree row for one season look and time of day."""
    img = Image.new('RGBA', (R.W, R.H), (0, 0, 0, 0))
    px = img.load()
    bare = look in ('winter', 'snow')
    pal = TREE.get(look)
    for y in range(R.H):
        for x in range(R.W):
            r = R.get(x, y)
            if r is None:
                continue
            c = None
            if r == 'g':
                c = lit(GROUND, phase)
            elif r in ('t', 'p'):
                c = lit(TRUNK, phase)
            elif isinstance(r, tuple):
                c = sk.BASE[phase]['lit2'] if phase in ('dawn', 'dusk', 'night') else lit('#cfd6dc', phase)
            elif bare:
                above = R.get(x, y - 1)
                top = above is None or above in ('t',)
                if look == 'snow' and top and sk.hsh(x, y, 24) < 0.8:
                    c = snow_col(phase)
                elif sk.hsh(x, y, 25) < 0.26 or (r == 'c3' and sk.hsh(x, y, 26) < 0.35):
                    c = lit(TWIG, phase)  # bare twigs: a sparse tangle where the canopy was
            else:
                c = lit(pal[{'c1': 0, 'c2': 1, 'c3': 2, 'ca': 3}[r]], phase)
            if c:
                px[x, y] = HEX(c) + (255,)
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


# ---------------------------------------------------------------- falling things
def fall_tile(seed, W, H, n, cols, shapes):
    rnd = random.Random(seed)
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = img.load()
    for _ in range(n):
        x, y = rnd.randrange(W), rnd.randrange(H)
        c = cols[rnd.randrange(len(cols))]
        for dx, dy in shapes[rnd.randrange(len(shapes))]:
            px[(x + dx) % W, (y + dy) % H] = c
    return img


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
    T = tree_roles()
    layers = {'far': sk.layer(224, 170, seed=5, kind='far'), 'mid': sk.layer(256, 150, seed=21, kind='mid'),
              'near': sk.layer(320, 150, seed=42, kind='near'), 'side': sk.side_structure()}
    for p in ca.PHASES:
        for look in ('spring', 'summer', 'autumn', 'winter', 'snow'):
            trees(T, look, p).save(os.path.join(OUT, f'trees-{look}-{p}.png'))
        for name, R in layers.items():
            snow_overlay(R, p, name).save(os.path.join(OUT, f'{name}-sn-{p}.png'))
    leaf = [[(0, 0), (1, 0)], [(0, 0), (1, 1)], [(0, 0), (0, 1), (1, 0)], [(0, 0), (1, 0), (1, 1)]]
    autumn = [HEX(c) + (255,) for c in ('#f4b63c', '#e0702c', '#c84a2a', '#ffd860', '#a63e2a')]
    fall_tile(51, 128, 128, 11, autumn, leaf).save(os.path.join(OUT, 'leaves.png'))
    fall_tile(52, 96, 96, 9, autumn, [[(0, 0)], [(0, 0), (1, 0)]]).save(os.path.join(OUT, 'leaves-far.png'))
    blossom = [HEX(c) + (255,) for c in ('#f6b8cc', '#ffd6e2', '#ffffff', '#e898b4')]
    fall_tile(53, 128, 128, 10, blossom, [[(0, 0), (1, 0)], [(0, 0)], [(0, 0), (0, 1)]]).save(os.path.join(OUT, 'petals.png'))
    fall_tile(54, 96, 96, 8, blossom, [[(0, 0)]]).save(os.path.join(OUT, 'petals-far.png'))
    fireflies(55).save(os.path.join(OUT, 'fireflies-a.png'))
    fireflies(56).save(os.path.join(OUT, 'fireflies-b.png'))


if __name__ == '__main__':
    main()
