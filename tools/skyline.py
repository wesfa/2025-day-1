"""Skyline layers for the City wallpaper: far, mid and near rows of buildings plus a tall foreground
structure at the left edge, all drawn as colour *roles* and painted per time of day (see city_art.py).

What makes it read as a dense city rather than a row of boxes:
  - several building types: setback blocks, platforms on thin stems, blocks raised on stilts, cantilevered
    slabs, industrial works with tanks and chimneys, cranes, needle spires;
  - buildings overlap, and thin rails, pipes and sagging cables with little lights run across the whole layer;
  - lights come in strips and clusters (lit floors), with beacons on tips and neon signs (vertical and boxed);
  - every layer is tinted toward the horizon haze by its distance, so far is pale and near is nearly black.
"""
import math
import random
from PIL import Image

HEX = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
TOHEX = lambda c: '#%02x%02x%02x' % tuple(max(0, min(255, int(round(v)))) for v in c)


def mix(a, b, t):
    a, b = HEX(a), HEX(b)
    return TOHEX([a[i] + (b[i] - a[i]) * t for i in range(3)])


# Per time of day: darkest silhouette colour, horizon colour (haze), lights, glass (day only), neon on/off
BASE = {
    'dawn': dict(dark='#170f1c', hz='#e48a5a', lit='#d0784a', lit2='#f0a060', hot='#ffd7a0', glass=None, neon=('#f0a034', '#ffd27a'), beacon='#ffb070'),
    'day': dict(dark='#2a3748', hz='#bcd7ee', lit='#a9c0d6', lit2='#dbe8f3', hot='#ffffff', glass=None, neon=('#6d675c', '#8b8270'), beacon=None),
    'golden': dict(dark='#2a1f28', hz='#f5c060', lit='#e0a070', lit2='#ffc890', hot='#fff0c0', glass=None, neon=('#9a7a58', '#b89468'), beacon=None),
    'dusk': dict(dark='#120a06', hz='#985420', lit='#c8742a', lit2='#f09a3a', hot='#ffd48a', glass=None, neon=('#f0a034', '#ffd27a'), beacon='#ffcf7a'),
    'night': dict(dark='#07080d', hz='#332f48', lit='#e0943a', lit2='#ffb54a', hot='#ffe2a0', glass=None, neon=('#ffb040', '#ffe6a0'), beacon='#ff9a50'),
}
# Tiled roofs (light course, dark course, eave line), lantern red, and the two extra neon colours (frame, glyph)
ROOF = {
    'dawn': ('#4a3040', '#3a2634', '#6a4050'), 'day': ('#5e4a4c', '#4a3a3e', '#7e6258'),
    'golden': ('#6a4636', '#54382c', '#946040'), 'dusk': ('#3a1e12', '#2a150d', '#5a3018'),
    'night': ('#1e1820', '#151218', '#33262e'),
}
LANTERN = {'on': ('#ff5a3c', '#ffb070'), 'off': '#a8483a'}
NEON2 = {'_t': (('#3ae0d0', '#b8fff4'), ('#5a7a78', '#6e8e8a')), '_p': (('#ff4a7a', '#ffc0d4'), ('#8a5a64', '#9a6e76'))}
# The pyramid sits in the sky haze, only a little darker than the sky behind it: face, shade face, rim, glow bands
PYR = {
    'dawn': ('#4c2b4e', '#412542', '#5e3a5c', '#e08a5a'),
    'day': ('#5e88b5', '#5279a3', '#7ea6d0', '#a9c3de'),
    'golden': ('#7e6e7e', '#b08a6a', '#94848e', '#ffd08a'),
    'dusk': ('#3d2718', '#332011', '#4d321e', '#d07a2e'),
    'night': ('#13172b', '#0f1222', '#1c2138', '#c8842e'),
}
WIN_LIT = {'dawn': 0.8, 'day': 0.22, 'golden': 0.42, 'dusk': 0.95, 'night': 1.4}
# distance -> how far toward the haze colour (0 = black silhouette), light dimming, base share of lit windows
DEPTH = {'side': (0.0, 0.0, 0.4), 'near': (0.04, 0.0, 0.4), 'mid': (0.24, 0.16, 0.36), 'far': (0.42, 0.34, 0.3), 'tower': (0.58, 0.5, 0.18)}

GLYPHS = [
    ['###', '#..', '##.', '#..', '###'], ['#.#', '#.#', '###', '..#', '..#'], ['###', '..#', '.#.', '#..', '###'],
    ['##.', '#.#', '##.', '#.#', '##.'], ['.#.', '###', '.#.', '.#.', '##.'], ['#..', '#..', '###', '#.#', '###'],
    ['###', '#.#', '#.#', '#.#', '#.#'], ['#.#', '.#.', '#.#', '.#.', '#.#'], ['###', '.#.', '.#.', '.#.', '###'],
    ['.##', '#..', '.#.', '..#', '##.'], ['#.#', '###', '#.#', '#.#', '#.#'],
]


class Roles:
    def __init__(self, W, H, wrap=True):
        self.W, self.H, self.wrap = W, H, wrap
        self.g = [[None] * W for _ in range(H)]

    def put(self, x, y, role, keep_lights=False):
        if self.wrap:
            x %= self.W
        if 0 <= x < self.W and 0 <= y < self.H:
            if keep_lights and isinstance(self.g[y][x], tuple):
                return
            self.g[y][x] = role

    def put_empty(self, x, y, role):
        """Draw only on open sky (for chains and things hanging in front of nothing)."""
        if self.get(x, y) is None:
            self.put(x, y, role)

    def get(self, x, y):
        if self.wrap:
            x %= self.W
        return self.g[y][x] if 0 <= x < self.W and 0 <= y < self.H else None

    def rect(self, x0, y0, w, h, role):
        for y in range(y0, y0 + h):
            for x in range(x0, x0 + w):
                self.put(x, y, role)

    def paint(self, fn):
        img = Image.new('RGBA', (self.W, self.H), (0, 0, 0, 0))
        px = img.load()
        for y in range(self.H):
            for x in range(self.W):
                r = self.g[y][x]
                if r is None:
                    continue
                c = fn(r, x, y)
                if c:
                    px[x, y] = HEX(c) + (255,)
        return img


def hsh(x, y, s=0):
    n = (x * 374761393 + y * 668265263 + s * 974711) & 0xFFFFFFFF
    n = (n ^ (n >> 13)) * 1274126177 & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535


# ---------------------------------------------------------------- pieces of buildings
def lights(R, rnd, x0, y0, w, h, style=None, occ=None):
    """Fill a facade with lights. Each light keeps a fixed score; darker times of day light more of them."""
    if w < 3 or h < 3:
        return
    style = style or rnd.choice(['dashes', 'dashes', 'strips', 'clusters', 'columns'])
    occ = rnd.random() if occ is None else occ  # how "busy" this building is
    if style == 'grid':
        sx, sy = rnd.choice([2, 3]), rnd.choice([3, 4])
        for y in range(y0 + 1, y0 + h - 1, sy):
            floor = rnd.random()
            for x in range(x0 + 1, x0 + w - 1, sx):
                R.put(x, y, ('w', floor * 0.5 + rnd.random() * 0.3 + (1 - occ) * 0.4))
    elif style == 'strips':  # whole floors lit as lines
        sy = rnd.choice([3, 4, 5])
        for y in range(y0 + 1, y0 + h - 1, sy):
            score = rnd.random() * 0.75 + (1 - occ) * 0.45
            a = x0 + 1 + rnd.randint(0, max(0, w // 4))
            b = x0 + w - 1 - rnd.randint(0, max(0, w // 4))
            for x in range(a, b):
                R.put(x, y, ('l', score + (0.25 if hsh(x, y, 4) > 0.86 else 0)))
    elif style == 'dashes':  # sparse short dashes on some floors (most of the facade stays dark)
        for y in range(y0 + 1, y0 + h - 1, rnd.choice([3, 4, 5])):
            if rnd.random() < 0.45:
                continue
            for _ in range(rnd.randint(1, 3)):
                L = rnd.randint(1, 4)
                xs = rnd.randint(x0, max(x0, x0 + w - L - 1))
                score = rnd.random() * 0.8 + (1 - occ) * 0.4
                for xx in range(xs, xs + L):
                    R.put(xx, y, ('l', score))
    elif style == 'columns':  # vertical light bands
        for x in range(x0 + 2, x0 + w - 1, rnd.choice([3, 4, 5])):
            score = rnd.random() * 0.8 + (1 - occ) * 0.4
            for y in range(y0 + 2, y0 + h - 1):
                if hsh(x, y, 7) > 0.2:
                    R.put(x, y, ('l', score))
    else:  # a few bright clusters
        for _ in range(max(1, w * h // 60)):
            cx, cy = rnd.randint(x0, x0 + w - 1), rnd.randint(y0, y0 + h - 1)
            score = rnd.random() * 0.7 + (1 - occ) * 0.35
            for dx in range(rnd.randint(1, 4)):
                for dy in range(0, rnd.randint(1, 3) * 2, 2):
                    if x0 <= cx + dx < x0 + w and y0 <= cy + dy < y0 + h:
                        R.put(cx + dx, cy + dy, ('w', score))


def floor_lines(R, rnd, x0, y0, w, h):
    step = rnd.choice([5, 6, 8])
    for y in range(y0 + step, y0 + h - 1, step):
        for x in range(x0 + 1, x0 + w):
            R.put(x, y, 'd', keep_lights=True)


def antenna(R, rnd, x, top, H):
    h = rnd.randint(4, 14)
    R.rect(x, top - h, 1, h, 'b')
    if rnd.random() < 0.5:
        R.rect(x - 1, top - h + 2, 3, 1, 'b')
    R.put(x, top - h - 1, 'k')


def block(R, rnd, x, w, h, H):
    top = H - h
    R.rect(x, top, w, h, 'b')
    R.rect(x, top, w, 1, 'e'); R.rect(x, top, 1, h, 'e')
    lights(R, rnd, x + 1, top + 2, w - 2, h - 3)
    if rnd.random() < 0.5:
        floor_lines(R, rnd, x, top, w, h)
    crown = rnd.random()
    if crown < 0.35 and w > 9:  # setback
        sw = rnd.randint(max(3, w // 3), w - 4)
        sx = x + rnd.randint(1, w - sw - 1)
        sh = rnd.randint(5, 16)
        R.rect(sx, top - sh, sw, sh, 'b'); R.rect(sx, top - sh, sw, 1, 'e'); R.rect(sx, top - sh, 1, sh, 'e')
        lights(R, rnd, sx + 1, top - sh + 2, sw - 2, sh - 2, style='dashes')
        if rnd.random() < 0.6:
            antenna(R, rnd, sx + sw // 2, top - sh, H)
    elif crown < 0.55 and w > 8:  # stepped crown
        cx, cw, cy = x, w, top
        for _ in range(rnd.randint(2, 3)):
            cx += 2; cw -= 4; cy -= 3
            if cw < 3:
                break
            R.rect(cx, cy, cw, 3, 'b'); R.rect(cx, cy, cw, 1, 'e')
        antenna(R, rnd, x + w // 2, cy, H)
    elif crown < 0.75:
        antenna(R, rnd, x + rnd.randint(1, max(1, w - 2)), top, H)


def stem_platform(R, rnd, x, w, H):
    """A wide platform (or two) on a thin stem, lights along the underside."""
    stem_w = rnd.choice([2, 3, 3, 4])
    cap_w = max(stem_w + 6, rnd.randint(10, max(11, w + 8)))
    cap_h = rnd.randint(5, 10)
    stem_h = rnd.randint(int(H * 0.3), int(H * 0.7))
    cx = x + w // 2
    R.rect(cx - stem_w // 2, H - stem_h, stem_w, stem_h, 'b')
    R.rect(cx - stem_w // 2, H - stem_h, 1, stem_h, 'e')
    for i in range(0, stem_h, 6):  # rungs / service lights on the stem
        if rnd.random() < 0.5:
            R.put(cx, H - stem_h + i + 3, ('w', rnd.random()))
    cy = H - stem_h - cap_h
    for i in range(cap_h):
        inset = 2 if i == 0 else 1 if i == 1 or i == cap_h - 1 else 0
        R.rect(cx - cap_w // 2 + inset, cy + i, cap_w - 2 * inset, 1, 'b')
    R.rect(cx - cap_w // 2 + 2, cy, cap_w - 4, 1, 'e')
    score = rnd.random() * 0.6
    for xx in range(cx - cap_w // 2 + 2, cx + cap_w // 2 - 2):
        R.put(xx, cy + cap_h - 1, ('l', score))
    lights(R, rnd, cx - cap_w // 2 + 2, cy + 2, cap_w - 4, cap_h - 3, style='strips')
    if rnd.random() < 0.55:  # a smaller pod on top
        pw, ph = max(4, cap_w // 2), rnd.randint(3, 6)
        R.rect(cx - pw // 2, cy - ph, pw, ph, 'b'); R.rect(cx - pw // 2, cy - ph, pw, 1, 'e')
        antenna(R, rnd, cx, cy - ph, H)


def stilts(R, rnd, x, w, H):
    """A block raised on thin legs with cross-bracing; the sky shows underneath."""
    lift = rnd.randint(8, 22)
    bh = rnd.randint(12, 32)
    top = H - lift - bh
    R.rect(x, top, w, bh, 'b')
    R.rect(x, top, w, 1, 'e'); R.rect(x, top, 1, bh, 'e')
    R.rect(x, top + bh - 1, w, 1, 's')
    legs = [x + 1, x + w - 2] + ([x + w // 2] if w > 14 else [])
    for lx in legs:
        R.rect(lx, H - lift, 1, lift, 'b')
    for i in range(lift):  # X bracing between the outer legs
        a = x + 1 + int((w - 3) * i / max(1, lift))
        R.put(a, H - lift + i, 'd'); R.put(x + w - 2 - (a - x - 1), H - lift + i, 'd')
    lights(R, rnd, x + 1, top + 2, w - 2, bh - 3)
    score = rnd.random() * 0.5
    for xx in range(x + 2, x + w - 2, 2):  # lights under the belly
        R.put(xx, top + bh, ('w', score))
    if rnd.random() < 0.5:
        antenna(R, rnd, x + rnd.randint(2, max(2, w - 3)), top, H)


def cantilever(R, rnd, x, w, H):
    """A narrow tower carrying a wider slab that overhangs both sides."""
    bw = max(4, w // 2)
    bh = rnd.randint(int(H * 0.25), int(H * 0.6))
    tw = w + rnd.randint(4, 10)
    th = rnd.randint(7, 14)
    bx = x + (w - bw) // 2
    R.rect(bx, H - bh, bw, bh, 'b'); R.rect(bx, H - bh, 1, bh, 'e')
    lights(R, rnd, bx + 1, H - bh + 2, bw - 2, bh - 3, style=rnd.choice(['columns', 'grid']))
    tx = x + w // 2 - tw // 2
    ty = H - bh - th
    R.rect(tx, ty, tw, th, 'b'); R.rect(tx, ty, tw, 1, 'e'); R.rect(tx, ty, 1, th, 'e')
    R.rect(tx, ty + th - 1, tw, 1, 's')
    score = rnd.random() * 0.5
    for xx in range(tx + 1, tx + tw - 1):
        R.put(xx, ty + th, ('l', score))  # underside glow
    lights(R, rnd, tx + 1, ty + 2, tw - 2, th - 3, style='strips')
    if rnd.random() < 0.6:
        antenna(R, rnd, tx + rnd.randint(2, tw - 3), ty, H)


def works(R, rnd, x, w, H):
    """Low plant with tanks, a chimney, pipes and maybe a gantry."""
    bh = rnd.randint(8, 20)
    R.rect(x, H - bh, w, bh, 'b'); R.rect(x, H - bh, w, 1, 'e')
    lights(R, rnd, x + 1, H - bh + 2, w - 2, bh - 3, style='clusters')
    xx = x + 1
    while xx < x + w - 5:
        kind = rnd.random()
        if kind < 0.45:  # round tank
            r = rnd.randint(3, 6)
            for dy in range(r * 2):
                half = int((r * r - (dy - r) ** 2) ** 0.5) if dy < r else r
                R.rect(xx + r - half, H - bh - dy - 1, half * 2, 1, 'b')
            R.rect(xx + r - 1, H - bh - r * 2 - 1, 2, 1, 'e')
            R.put(xx + r, H - bh - r, ('w', rnd.random()))
            xx += r * 2 + 1
        elif kind < 0.7:  # chimney
            ch = rnd.randint(10, 26)
            R.rect(xx, H - bh - ch, 2, ch, 'b'); R.rect(xx, H - bh - ch, 1, ch, 'e')
            R.put(xx, H - bh - ch - 1, 'k')
            xx += 4
        else:  # gantry
            gh = rnd.randint(8, 16)
            gw = rnd.randint(5, 9)
            R.rect(xx, H - bh - gh, 1, gh, 'b'); R.rect(xx + gw, H - bh - gh, 1, gh, 'b'); R.rect(xx, H - bh - gh, gw + 1, 1, 'b')
            for i in range(gh):
                R.put(xx + int(gw * i / gh), H - bh - gh + i, 'd')
            xx += gw + 2
    py = H - bh + rnd.randint(2, max(2, bh - 3))  # a pipe along the front
    for p in range(x - 3, x + w + 3):
        R.put(p, py, 'd', keep_lights=True)


def crane(R, rnd, x, H, h):
    top = H - h
    R.rect(x, top, 1, h, 'b')
    for y in range(top, H, 3):
        R.put(x + 1, y, 'd')
    L, C = rnd.randint(14, 26), rnd.randint(5, 8)
    R.rect(x - C, top, L + C, 1, 'b')
    R.rect(x - C, top + 1, 3, 2, 'b')  # counterweight
    hook = rnd.randint(6, 16)
    hx = x + rnd.randint(L // 2, L - 1)
    for y in range(top + 1, top + hook):
        R.put(hx, y, 'd')
    R.put(x, top - 1, 'k')
    R.put(x + L - 1, top, 'k')


def pod(R, rnd, x, w, H):
    """A dark rounded canopy on a stem or legs, like a tree made of buildings, banded with lights."""
    stem_h = rnd.randint(int(H * 0.18), int(H * 0.5))
    stem_w = rnd.randint(2, 5)
    cw = max(12, w + rnd.randint(4, 12))
    ch = rnd.randint(12, 24)
    cx = x + w // 2
    base = H - stem_h
    R.rect(cx - stem_w // 2, base, stem_w, stem_h, 'b')
    if rnd.random() < 0.5:  # two splayed legs
        for i in range(stem_h):
            R.put(cx - stem_w // 2 - 1 - i // 5, base + i, 'b'); R.put(cx + stem_w // 2 + 1 + i // 5, base + i, 'b')
    top = base - ch
    for i in range(ch):
        grow = min(1.0, 0.45 + i * 0.2)
        shrink = 1.0 if i < ch - 3 else 0.9 - (i - (ch - 3)) * 0.12
        half = int(cw / 2 * grow * shrink)
        lump = 1 if (i < 4 and hsh(cx, i, 5) > 0.55) else 0
        R.rect(cx - half - lump, top + i, 2 * half + lump, 1, 'b')
    for i in range(3):  # a lumpy crown
        bx = cx - cw // 3 + rnd.randint(0, max(1, 2 * cw // 3))
        R.rect(bx, top - 2, rnd.randint(3, 6), 2, 'b')
    R.rect(cx - cw // 4, top, cw // 2, 1, 'e')
    occ = rnd.random()
    for yy in range(top + 3, base - 1, rnd.choice([3, 4])):
        score = rnd.random() * 0.8 + (1 - occ) * 0.35
        span = int(cw / 2 * 0.7)
        for xx in range(cx - span + rnd.randint(0, 3), cx + span - rnd.randint(0, 3)):
            if R.get(xx, yy) == 'b':
                R.put(xx, yy, ('l', score))
    if rnd.random() < 0.6:
        antenna(R, rnd, cx + rnd.randint(-cw // 4, cw // 4), top - 2, H)


def wedge(R, rnd, x, w, H):
    """A big monolith with one sloping side."""
    w = max(w, 18)
    h = rnd.randint(int(H * 0.55), int(H * 0.92))
    tw = rnd.randint(6, 10)  # a flat top, not a spike
    flip = rnd.random() < 0.5
    top = H - h
    for y in range(top, H):
        t = (y - top) / h
        span = tw + int((w - tw) * t)
        x0 = x + (w - span if flip else 0)
        R.rect(x0, y, span, 1, 'b')
        R.put(x0 if flip else x0 + span - 1, y, 'e')
    R.rect(x + (w - tw if flip else 0), top, tw, 1, 'e')
    occ = rnd.random()
    for yy in range(top + 6, H - 2, rnd.choice([4, 5, 6])):
        t = (yy - top) / h
        span = tw + int((w - tw) * t)
        x0 = x + (w - span if flip else 0)
        score = rnd.random() * 0.8 + (1 - occ) * 0.4
        a, b = (x0 + 2, x0 + min(span - 2, rnd.randint(3, 10))) if not flip else (x0 + span - min(span - 2, rnd.randint(3, 10)), x0 + span - 2)
        for xx in range(a, b):
            R.put(xx, yy, ('l', score))
    for i in range(rnd.randint(1, 3)):
        antenna(R, rnd, x + (w - 3 if flip else 1) + i, top, H)


def hang(R, rnd, x, y, L):
    """A chain hanging straight down from an edge, a small lamp at the end."""
    for i in range(L):
        if i % 3 != 2:
            R.put_empty(x, y + i, 'd')
    R.put_empty(x, y + L, ('l', rnd.random() * 0.6))


def stack(R, rnd, x, w, H):
    """A megastructure: a narrow core carrying wide decks at intervals, boxy modules sitting on them, chains
    hanging off the deck edges and lights strung under each deck."""
    core_w = rnd.randint(4, 8)
    h = rnd.randint(int(H * 0.55), int(H * 0.9))
    cx = x + w // 2
    top = H - h
    x0 = cx - core_w // 2
    R.rect(x0, top, core_w, h, 'b'); R.rect(x0, top, 1, h, 'e')
    if rnd.random() < 0.6:  # a light strip up the core
        score = rnd.random() * 0.7
        for y in range(top + 3, H - 2):
            if hsh(cx, y, 9) > 0.25:
                R.put(cx, y, ('l', score))
    y = top + rnd.randint(4, 10)
    while y < H - 14:
        dw, dh = rnd.randint(core_w + 6, core_w + 22), rnd.randint(2, 5)
        dx0 = cx - dw // 2 + rnd.randint(-4, 4)
        R.rect(dx0, y, dw, dh, 'b'); R.rect(dx0, y, dw, 1, 'e'); R.rect(dx0, y + dh - 1, dw, 1, 's')
        score = rnd.random() * 0.7
        for xx in range(dx0 + 1, dx0 + dw - 1, 2):  # lights under the deck
            R.put(xx, y + dh, ('w', score + (0.3 if hsh(xx, y, 2) > 0.7 else 0)))
        if rnd.random() < 0.5:  # a box module on the deck
            mw, mh = rnd.randint(4, 9), rnd.randint(3, 7)
            mx = dx0 + rnd.randint(0, max(0, dw - mw))
            R.rect(mx, y - mh, mw, mh, 'b'); R.rect(mx, y - mh, mw, 1, 'e')
            lights(R, rnd, mx, y - mh + 1, mw, mh, style='dashes')
        if rnd.random() < 0.4:
            hang(R, rnd, dx0 + (0 if rnd.random() < 0.5 else dw - 1), y + dh, rnd.randint(5, 14))
        y += dh + rnd.randint(8, 18)
    for _ in range(rnd.randint(1, 2)):
        antenna(R, rnd, x0 + rnd.randint(0, core_w - 1), top, H)


def hab(R, rnd, x, w, H):
    """A slab with boxes bolted onto its sides at odd heights, a pipe down the face, roof clutter."""
    h = rnd.randint(int(H * 0.35), int(H * 0.8))
    top = H - h
    R.rect(x, top, w, h, 'b'); R.rect(x, top, w, 1, 'e'); R.rect(x, top, 1, h, 'e')
    lights(R, rnd, x + 1, top + 2, w - 2, h - 3, style=rnd.choice(['dashes', 'dashes', 'clusters', 'strips']))
    for _ in range(rnd.randint(2, 5)):
        mw, mh = rnd.randint(3, 8), rnd.randint(3, 9)
        my = rnd.randint(top + 2, max(top + 2, H - mh - 4))
        mx = x - mw + 1 if rnd.random() < 0.5 else x + w - 1
        R.rect(mx, my, mw, mh, 'b'); R.rect(mx, my, mw, 1, 'e'); R.rect(mx, my + mh - 1, mw, 1, 's')
        if rnd.random() < 0.6:
            R.put(mx + mw // 2, my + mh // 2, ('w', rnd.random()))
    if rnd.random() < 0.6:
        pxx = x + rnd.randint(1, max(1, w - 2))
        for y in range(top + 1, H):
            R.put(pxx, y, 'd', keep_lights=True)
    if rnd.random() < 0.4:
        rw = rnd.randint(3, max(3, w // 2))
        R.rect(x + rnd.randint(0, max(0, w - rw)), top - 3, rw, 3, 'b')
    if rnd.random() < 0.6:
        antenna(R, rnd, x + rnd.randint(1, max(1, w - 2)), top, H)


def mono(R, rnd, x, w, H):
    """A tall thin shaft with a wide hammerhead top and a glowing strip underneath it."""
    sw = rnd.randint(3, 6)
    h = rnd.randint(int(H * 0.6), H - 10)
    cx = x + w // 2
    top = H - h
    R.rect(cx - sw // 2, top, sw, h, 'b'); R.rect(cx - sw // 2, top, 1, h, 'e')
    hw, hh = rnd.randint(sw + 8, sw + 18), rnd.randint(4, 9)
    hx = cx - hw // 2
    for i in range(hh):
        inset = 1 if i in (0, hh - 1) else 0
        R.rect(hx + inset, top + i, hw - 2 * inset, 1, 'b')
    R.rect(hx + 1, top, hw - 2, 1, 'e')
    score = rnd.random() * 0.6
    for xx in range(hx + 2, hx + hw - 2):
        R.put(xx, top + hh, ('l', score))
    lights(R, rnd, hx + 1, top + 2, hw - 2, hh - 2, style='strips')
    score = rnd.random() * 0.8
    for y in range(top + hh + 3, H - 3, 2):
        R.put(cx, y, ('l', score))
    antenna(R, rnd, cx, top, H)


def chains(R, rnd, gap=(26, 90), sag=(5, 14), lamp=5, skip=0.25, lanterns=False):
    """Chains slung between the tallest tops, beaded with lamps (or red paper lanterns hanging from them): dark
    dashes by day, strings of lights at night."""
    tops = [next((y for y in range(R.H) if R.get(x, y) is not None), R.H) for x in range(R.W)]
    peaks = []
    for x in sorted(range(R.W), key=lambda x: tops[x]):
        if tops[x] > R.H * 0.62:
            break
        if all(min(abs(x - p), R.W - abs(x - p)) >= gap[0] for p in peaks):
            peaks.append(x)
    peaks.sort()
    for i, a in enumerate(peaks):
        b = peaks[(i + 1) % len(peaks)]
        if b <= a:
            b += R.W
        if b - a > gap[1] or rnd.random() < skip:
            continue
        ya, yb = tops[a % R.W] + rnd.randint(2, 6), tops[b % R.W] + rnd.randint(2, 6)
        s, n = rnd.randint(*sag), b - a
        for j in range(1, n):
            t = j / n
            y = int(round(ya + (yb - ya) * t + s * 4 * t * (1 - t)))
            if j % 3 == 2:
                continue  # links: two pixels on, one off
            if j % (lamp * 3) == 0:
                if lanterns:
                    R.put(a + j, y, 'd'); R.put_empty(a + j, y + 1, 'lan'); R.put_empty(a + j, y + 2, 'lan')
                else:
                    R.put(a + j, y, ('l', rnd.random() * 0.7))
            else:
                R.put(a + j, y, 'd', keep_lights=True)


# ---------------------------------------------------------------- distinct silhouettes (after the reference)
def chunk(R, cx, cy, w, h, step=2, lumpy=0.0, seed=0):
    """A chunky rounded mass: a squarish ellipse whose edges step 2 px at a time (blocky curves), the odd lump."""
    top = cy - h // 2
    for i in range(h):
        t = abs((i + 0.5) / h * 2 - 1)
        half = int((w / 2) * (1 - t ** 3) ** (1 / 3)) // step * step
        if lumpy and hsh(cx, (top + i) // 3, seed) < lumpy:
            half += step
        if half > 0:
            R.rect(cx - half, top + i, 2 * half, 1, 'b')


def rim(R, x0, x1, y0, y1):
    """Light the top and left-hand edges of the body pixels in a box (the haze catches them)."""
    for y in range(max(0, y0), min(R.H, y1)):
        for x in range(x0, x1):
            if R.get(x, y) == 'b' and (R.get(x, y - 1) is None or R.get(x - 1, y) is None):
                R.put(x, y, 'e')


def floors(R, rnd, x0, x1, y0, y1, gap=(3, 4), skip=0.35):
    """Lit floors across whatever body is in the box: broken dashes, some floors dark."""
    occ = rnd.random()
    for y in range(y0, y1, rnd.choice(gap)):
        if rnd.random() < skip:
            continue
        score = rnd.random() * 0.8 + (1 - occ) * 0.3
        for x in range(x0, x1):
            if R.get(x, y) == 'b' and hsh(x // 2, y, 6) > 0.3:
                R.put(x, y, ('l', score))


def treetower(R, rnd, x, w, H):
    """A giant tree made of buildings: a thick trunk with roots, rising into a big lumpy canopy of overlapping
    rounded blocks, lit floors banded across it and lamps hanging underneath."""
    cw, ch = max(24, w + rnd.randint(6, 18)), rnd.randint(18, 30)
    tw, trunk_h = rnd.randint(5, 8), rnd.randint(int(H * 0.22), int(H * 0.42))
    cx, base = x + w // 2, H - trunk_h
    R.rect(cx - tw // 2, base - 6, tw, trunk_h + 6, 'b')
    for i in range(7):  # roots
        R.put(cx - tw // 2 - 1 - i // 2, H - 7 + i, 'b'); R.put(cx + tw - tw // 2 + i // 2, H - 7 + i, 'b')
    cy = base - ch // 2
    chunk(R, cx, cy, cw, ch, lumpy=0.3, seed=x)
    for _ in range(rnd.randint(2, 4)):  # lumps on the crown and sides
        mw, mh = rnd.randint(cw // 4, cw // 2), rnd.randint(ch // 3, ch // 2 + 2)
        chunk(R, cx + rnd.randint(-cw // 3, cw // 3), cy - ch // 2 + rnd.randint(0, ch // 3), mw, mh)
    rim(R, cx - cw, cx + cw, base - ch * 2, base + 1)
    floors(R, rnd, cx - cw // 2 + 2, cx + cw // 2 - 2, base - ch - 4, base - 1)
    for xx in range(cx - cw // 2 + 3, cx + cw // 2 - 3, 4):  # lamps hanging under the canopy
        if rnd.random() < 0.6:
            R.put_empty(xx, base + 1 + rnd.randint(0, 3), ('l', rnd.random() * 0.6))
    score = rnd.random() * 0.7  # a light strip up the trunk
    for yy in range(base + 2, H - 3, 2):
        R.put(cx, yy, ('l', score))


def crown(R, rnd, x, w, H):
    """A shaft carrying a crown of slabs of different widths stacked off-centre, like boxes balanced on a pole."""
    sw, sh = rnd.randint(5, 9), rnd.randint(int(H * 0.28), int(H * 0.5))
    cx, y = x + w // 2, H - sh
    R.rect(cx - sw // 2, y, sw, sh, 'b')
    score = rnd.random() * 0.7
    for yy in range(y + 3, H - 3, 3):
        if hsh(cx, yy, 8) > 0.45:
            R.put(cx, yy, ('l', score))
    lo, hi = cx - sw, cx + sw
    n = rnd.randint(3, 5)
    for i in range(n):
        sw2 = rnd.randint(sw + 6, sw + 26) if i < n - 1 else rnd.randint(sw, sw + 10)
        h2 = rnd.randint(3, 8)
        y -= h2
        x0 = cx - sw2 // 2 + rnd.randint(-7, 7)
        R.rect(x0, y, sw2, h2, 'b'); R.rect(x0, y + h2 - 1, sw2, 1, 's')
        lights(R, rnd, x0 + 1, y + 1, sw2 - 2, h2 - 1, style='dashes')
        lo, hi = min(lo, x0), max(hi, x0 + sw2)
    rim(R, lo - 1, hi + 1, y - 1, H)
    if rnd.random() < 0.35:
        antenna(R, rnd, cx + rnd.randint(-3, 3), y, H)


def legged(R, rnd, x, w, H):
    """A tall block raised high on long thin legs with cross-beams; the city shows through underneath."""
    w = max(w, 18)
    lift, bh = rnd.randint(int(H * 0.28), int(H * 0.48)), rnd.randint(14, 28)
    top = H - lift - bh
    R.rect(x, top, w, bh, 'b')
    if rnd.random() < 0.7:  # a smaller block set back on the roof
        rw = rnd.randint(w // 3, w * 2 // 3)
        R.rect(x + rnd.randint(0, w - rw), top - rnd.randint(4, 9), rw, 9, 'b')
    R.rect(x, top + bh - 1, w, 1, 's')
    lights(R, rnd, x + 1, top + 2, w - 2, bh - 3, style=rnd.choice(['dashes', 'strips']))
    legs = sorted({x + 1, x + w - 2, *[x + rnd.randint(3, w - 4) for _ in range(rnd.randint(0, 2))]})
    for lx in legs:
        R.rect(lx, H - lift, 1, lift, 'b')
    for yy in (H - lift + lift // 3, H - lift + 2 * lift // 3):  # cross-beams
        for xx in range(legs[0], legs[-1] + 1):
            R.put(xx, yy, 'd', keep_lights=True)
    for xx in range(x + 2, x + w - 2, 3):
        R.put(xx, top + bh, ('w', rnd.random() * 0.6))
    rim(R, x - 1, x + w + 1, top - 10, top + bh)


def archhall(R, rnd, x, w, H):
    """A low hall with a rounded roof and a big arched opening at its foot, lit inside."""
    w = max(w, 18)
    h, cx = rnd.randint(14, 26), x + w // 2
    top, r = H - h, max(4, w // 4)
    for yy in range(top, H):
        t = (yy - top) / max(1.0, h * 0.35)
        half = w // 2 if t >= 1 else int((w // 2) * (1 - (1 - t) ** 2) ** 0.5) // 2 * 2
        for xx in range(cx - half, cx + half):
            if math.hypot(xx + 0.5 - cx, H - yy) <= r:
                continue  # the opening
            R.put(xx, yy, 'b')
    for xx in range(cx - r + 2, cx + r - 2):
        R.put(xx, H - 1, ('l', rnd.random() * 0.4))
    rim(R, x - 1, x + w + 1, top - 1, H)
    lights(R, rnd, x + 2, top + 3, w - 4, max(3, h - r - 5), style='dashes')


def slant(R, rnd, x, w, H):
    """One long sloping roof with diagonal struts across the face and a mast at the high end."""
    w = max(w, 22)
    lo, hi = rnd.randint(14, 26), rnd.randint(int(H * 0.32), int(H * 0.55))
    flip = rnd.random() < 0.5
    height = lambda i: int(lo + (hi - lo) * ((1 - i / (w - 1)) if flip else i / (w - 1)))
    for i in range(w):
        R.rect(x + i, H - height(i), 1, height(i), 'b'); R.put(x + i, H - height(i), 'e')
    for k in (7, 14, 21):  # struts parallel to the roof
        for i in range(w):
            if height(i) - k > 3 and (i + k) % 2 == 0:
                R.put(x + i, H - height(i) + k, 'd')
    floors(R, rnd, x + 1, x + w - 1, H - lo + 2, H - 2, gap=(4, 5))
    mx = x if flip else x + w - 1
    R.rect(mx, H - hi - 8, 1, 8, 'b'); R.put(mx, H - hi - 9, 'k')


def dome(R, rnd, x, w, H):
    """A round-topped building on a short base, ribbed, with a band of light round its foot."""
    w = max(w, 12)
    r, base_h = w // 2, rnd.randint(4, int(H * 0.3))
    cx = x + r
    R.rect(x, H - base_h, w, base_h, 'b')
    for yy in range(r):
        half = int((r * r - yy * yy) ** 0.5) // 2 * 2
        R.rect(cx - half, H - base_h - yy - 1, 2 * half, 1, 'b')
    for k in (-r // 2, 0, r // 2):  # ribs
        for yy in range(r - 2):
            R.put(cx + int(k * (1 - yy / r)), H - base_h - yy - 1, 'd')
    score = rnd.random() * 0.6
    for xx in range(x + 1, x + w - 1):
        R.put(xx, H - base_h + 1, ('l', score))
    rim(R, x - 1, x + w + 1, H - base_h - r - 1, H)
    if rnd.random() < 0.5:
        antenna(R, rnd, cx, H - base_h - r, H)


def slice_edges(R, seed, steps=(-4, -2, 0, 0, 2, 4), band=(3, 8)):
    """Cut buildings into horizontal slabs that step in and out: each side edge is shifted by a few pixels per band
    of rows (the whole band moves together), so outlines become stacked chunks with ledges and overhangs. Edges
    only pull in where the wall is thick, so thin legs and trunks keep their shape; a ledge gets a shaded underside."""
    W, H = R.W, R.H
    solid = lambda r: r in ('b', 'e', 's') or isinstance(r, tuple)
    snap = [[R.get(x, y) for x in range(W)] for y in range(H)]
    sb = lambda x, y: 0 <= y < H and solid(snap[y][x % W])
    for y in range(4, H - 4):
        for x in range(W):
            if not sb(x, y):
                continue
            for d in (-1, 1):  # left edge (sky on the left) and right edge (sky on the right)
                if sb(x + d, y) or snap[y][(x + d) % W] is not None:
                    continue
                region = (x // 6) * 2 + (d > 0)
                bh = band[0] + int(hsh(region, 0, seed) * (band[1] - band[0]))
                k = steps[int(hsh(region, (y + int(hsh(region, 1, seed) * bh)) // bh, seed + 5) * len(steps))]
                if k > 0:      # stick out
                    for i in range(1, k + 1):
                        if snap[y][(x + d * i) % W] is None:
                            R.put(x + d * i, y, 'b')
                    if not sb(x + d, y + 1):
                        for i in range(1, k + 1):
                            if R.get(x + d * i, y + 1) is None:
                                R.put(x + d * i, y + 1, 's')
                elif k < 0 and all(sb(x - d * i, y) for i in range(1, -k + 4)):  # pull in (thick walls only)
                    for i in range(0, -k):
                        R.put(x - d * i, y, None)


# ---------------------------------------------------------------- old-town houses and shops (second reference)
def roof(R, x0, w, y, h, over=3):
    """A tiled roof with upturned eaves above the wall top at row y: courses of tiles (alternating r1 / r2) that
    narrow toward the ridge along a curve, an eave line ('re') at the bottom, tips curling up at both ends."""
    half = w / 2 + over
    for i in range(h):
        inset = int(((i + 1) / (h + 1)) ** 1.5 * (half - 2))
        xa, xb = x0 - over + inset, x0 + w + over - inset
        role = 're' if i == 0 else ('r1' if i % 2 else 'r2')
        for xx in range(xa, xb):
            R.put(xx, y - 1 - i, role)
    R.put(x0 - over - 1, y - 2, 're'); R.put(x0 + w + over, y - 2, 're')


def window_grid(R, rnd, x0, y0, w, h, ac=0.25):
    """Rows of 2x2 windows in frames, mostly lit warm (homes), with AC units hung beside some of them."""
    occ = rnd.random() * 0.3
    for gy in range(y0, y0 + h - 2, 4):
        floor = rnd.random() * 0.4
        for gx in range(x0, x0 + w - 2, 4):
            v = floor + rnd.random() * 0.35 + occ     # homes: most windows glow after dark
            for a in (0, 1):
                for b in (0, 1):
                    R.put(gx + a, gy + b, ('w', v))
            R.put(gx, gy + 2, 's'); R.put(gx + 1, gy + 2, 's')       # sill
            if rnd.random() < ac:
                R.put(gx + 2, gy + 1, 'e'); R.put(gx + 2, gy + 2, 'd')   # AC unit


def house(R, rnd, x, w, H):
    """An old-style house: walls with a lit window grid, AC units and a balcony, under a tiled roof with upturned
    eaves; often one or two smaller storeys stacked on top, each with its own roof (pagoda-like). Sometimes it
    stands on a plain base block."""
    w = max(w, 16)
    lift = rnd.randint(int(H * 0.12), int(H * 0.4)) if rnd.random() < 0.55 else 0
    if lift:
        R.rect(x + 1, H - lift, w - 2, lift, 'b')
        lights(R, rnd, x + 2, H - lift + 2, w - 4, lift - 3, style='dashes')
    y, cx0, cw = H - lift, x, w
    for t in range(rnd.choice([1, 2, 2, 3])):
        bh = rnd.randint(9, 15) if t == 0 else rnd.randint(6, 10)
        top = y - bh
        R.rect(cx0, top, cw, bh, 'b'); R.rect(cx0, top, 1, bh, 'e')
        window_grid(R, rnd, cx0 + 2, top + 2, cw - 3, bh - 2)
        if t == 0 and bh > 10 and rnd.random() < 0.7:                  # a balcony with a railing
            by = top + bh // 2
            for xx in range(cx0 - 1, cx0 + cw + 1):
                R.put(xx, by, 'd'); R.put(xx, by + 2, 'e')
            for xx in range(cx0 - 1, cx0 + cw + 1, 2):
                R.put(xx, by + 1, 'd')
        rh = rnd.randint(5, 7) if t == 0 else rnd.randint(4, 6)
        roof(R, cx0, cw, top, rh, over=rnd.randint(3, 5))
        y = top - rh
        nw = max(8, cw - rnd.randint(4, 9))
        cx0, cw = cx0 + (cw - nw) // 2, nw
        if t == 0 and rnd.random() < 0.3:
            break
    if rnd.random() < 0.5:  # a finial or a little mast on the ridge
        R.rect(cx0 + cw // 2, y - 3, 1, 3, 'b'); R.put(cx0 + cw // 2, y - 4, 'k')


def shop(R, rnd, x, w, H):
    """A low shop on the waterfront: a glowing shopfront, a striped awning, a lit floor or two above."""
    w = max(w, 14)
    h = rnd.randint(12, 20)
    top = H - h
    R.rect(x, top, w, h, 'b'); R.rect(x, top, 1, h, 'e'); R.rect(x, top, w, 1, 'e')
    for yy in range(H - 6, H - 1):                                     # the shopfront
        for xx in range(x + 2, x + w - 2):
            R.put(xx, yy, ('l', 0.0 if (xx - x) % 6 else 0.9))
    for xx in range(x, x + w):                                         # awning
        R.put(xx, H - 8, 'r1' if (xx // 2) % 2 else 'r2'); R.put(xx, H - 7, 'r2' if (xx // 2) % 2 else 'r1')
    R.put(x - 1, H - 7, 're'); R.put(x + w, H - 7, 're')
    window_grid(R, rnd, x + 2, top + 2, w - 3, max(3, h - 11), ac=0.4)
    if rnd.random() < 0.5:
        roof(R, x, w, top, rnd.randint(2, 3), over=2)


def gridtower(R, rnd, x, w, H):
    """A plain tall tower covered in a grid of small windows: the dense wall of the city behind."""
    w = max(w, 10)
    h = rnd.randint(int(H * 0.5), H - 8)
    top = H - h
    R.rect(x, top, w, h, 'b'); R.rect(x, top, 1, h, 'e'); R.rect(x, top, w, 1, 'e')
    occ = rnd.random()
    for yy in range(top + 2, H - 2, 3):
        for xx in range(x + 1, x + w - 1, 2):
            R.put(xx, yy, ('w', rnd.random() * 0.9 + (1 - occ) * 0.35))
    if rnd.random() < 0.5:
        sw = max(3, w // 2)
        R.rect(x + (w - sw) // 2, top - 5, sw, 5, 'b')
        antenna(R, rnd, x + w // 2, top - 5, H)


def chop(R, seed, notch=0.22, bump=0.16, clutter=0.3, panels=0.05):
    """Break up boxy outlines, on a 2x2 grid so it stays chunky pixel art: bite chunks out of edges (only where the
    wall is thick, so legs and trunks stay whole), stick small blocks out of the sides (units, balconies, pipes),
    scatter stubs and boxes on the roofs, and patch big flat faces with darker panels. Then re-light the top and
    left-hand edges of the new outline."""
    W, H = R.W, R.H
    solid = lambda r: r in ('b', 'e', 's') or isinstance(r, tuple)
    snap = [[R.get(x, y) for x in range(W)] for y in range(H)]
    cw, ch = W // 2, H // 2
    def full(i, j):
        if not 0 <= j < ch:
            return j >= ch  # below the layer counts as solid ground
        return all(solid(snap[2 * j + b][(2 * i + a) % W]) for a in (0, 1) for b in (0, 1))
    def empty(i, j):
        if not 0 <= j < ch:
            return j < 0
        return all(snap[2 * j + b][(2 * i + a) % W] is None for a in (0, 1) for b in (0, 1))
    def fill(i, j, role):
        for a in (0, 1):
            for b in (0, 1):
                R.put(2 * i + a, 2 * j + b, role)
    for j in range(1, ch - 2):
        for i in range(cw):
            if not full(i, j):
                continue
            for di, dj in ((-1, 0), (1, 0), (0, -1)):
                if not empty(i + di, j + dj):
                    continue
                q = hsh(i, j, seed + di * 3 + dj * 7)
                thick = all(full(i - di * k, j - dj * k) for k in (1, 2, 3))
                if q < notch and thick:
                    fill(i, j, None)                                   # a bite out of the edge
                    if hsh(i, j, seed + 19) > 0.6 and all(full(i - di * k, j - dj * k) for k in (2, 3, 4)):
                        fill(i - di, j - dj, None)                     # sometimes a deeper bite
                    break
                if q > 1 - bump and di and thick:                      # a block sticking out of a thick wall
                    fill(i + di, j, 'b')
                    if hsh(i, j, seed + 11) > 0.6 and empty(i + 2 * di, j):
                        fill(i + 2 * di, j, 'b')
                    if hsh(i, j, seed + 12) > 0.5:
                        R.put(2 * (i + di) + (1 if di > 0 else 0), 2 * j + 2, 's')
                    break
                if dj == -1 and q > 1 - clutter:                       # roof clutter: a stub, a box, a chimney
                    kind = hsh(i, j, seed + 13)
                    x0, y0 = 2 * i, 2 * j - 1
                    if kind < 0.4:
                        R.put(x0, y0, 'b'); R.put(x0, y0 - 1, 'b')
                    elif kind < 0.75:
                        for a in range(3):
                            R.put(x0 + a, y0, 'b'); R.put(x0 + a, y0 - 1, 'b')
                    else:
                        for b in range(4):
                            R.put(x0 + 1, y0 - b, 'b')
                        R.put(x0, y0 - 3, 'b'); R.put(x0 + 2, y0 - 3, 'b')
                    break
            else:
                # deep inside a big face: now and then a darker panel
                if panels and all(full(i + a, j + b) for a in (-1, 0, 1) for b in (-1, 0, 1)) and hsh(i, j, seed + 17) < panels:
                    w = 2 + int(hsh(i, j, seed + 18) * 4)
                    for a in range(w):
                        for b in range(2):
                            if R.get(2 * i + a, 2 * j + b) == 'b':
                                R.put(2 * i + a, 2 * j + b, 's')
    for y in range(H):  # re-light the outline: top and left-hand edges catch the haze
        for x in range(W):
            if R.get(x, y) == 'b' and (R.get(x, y - 1) is None or R.get(x - 1, y) is None):
                R.put(x, y, 'e')


def spire(R, rnd, x, H, h):
    top = H - h
    R.rect(x, top, 2, h, 'b'); R.rect(x, top, 1, h, 'e')
    for y in range(top + 8, H - 4, rnd.randint(9, 16)):
        R.rect(x - 1, y, 4, 1, 'b')
        R.put(x - 1, y + 1, ('w', rnd.random() * 0.8))
    R.rect(x, top - 8, 1, 8, 'b')
    R.put(x, top - 9, 'k')


def neon_v(R, rnd, x, y, glyphs, c=''):
    h = glyphs * 6 + 3
    nf, ng = 'nf' + c, 'ng' + c
    for yy in range(y, y + h):
        R.put(x, yy, nf); R.put(x + 6, yy, nf)
    for xx in range(x, x + 7):
        R.put(xx, y, nf); R.put(xx, y + h - 1, nf)
    R.put(x + 3, y - 1, nf); R.put(x + 3, y - 2, nf); R.put(x + 3, y + h, nf)
    for i in range(glyphs):
        g = GLYPHS[rnd.randrange(len(GLYPHS))]
        for gy, row in enumerate(g):
            for gx, ch in enumerate(row):
                if ch == '#':
                    R.put(x + 2 + gx, y + 2 + i * 6 + gy, ng)


def neon_box(R, rnd, x, y, glyphs, pole=0, c=''):
    w = glyphs * 4 + 3
    nf, ng = 'nf' + c, 'ng' + c
    for xx in range(x, x + w):
        R.put(xx, y, nf); R.put(xx, y + 8, nf)
    for yy in range(y, y + 9):
        R.put(x, yy, nf); R.put(x + w - 1, yy, nf)
    for i in range(glyphs):
        g = GLYPHS[rnd.randrange(len(GLYPHS))]
        for gy, row in enumerate(g):
            for gx, ch in enumerate(row):
                if ch == '#':
                    R.put(x + 2 + i * 4 + gx, y + 2 + gy, ng)
    if pole:
        R.rect(x + w // 2, y + 9, 1, pole, 'b')


def rail(R, rnd, y, every=7, posts=0):
    """A thin line across the whole layer with a small light every few pixels, maybe on posts."""
    for x in range(R.W):
        R.put(x, y, 'd', keep_lights=True)
        if x % every == every // 2:
            R.put(x, y - 1, ('l', rnd.random() * 0.9))
    if posts:
        for x in range(rnd.randrange(posts), R.W, posts):
            for yy in range(y + 1, R.H):
                if R.get(x, yy) is not None:
                    break
                R.put(x, yy, 'd')


def deck(R, rnd, y, every=31):
    """An elevated deck right across the layer: a 3 px band with lights underneath, on legs."""
    for x in range(R.W):
        R.put(x, y, 'e'); R.put(x, y + 1, 'b'); R.put(x, y + 2, 's')
        if x % 5 == 2:
            R.put(x, y + 3, ('l', rnd.random() * 0.8))
        if x % 9 == 4:
            R.put(x, y + 1, ('w', rnd.random() * 0.9))
    for x in range(rnd.randrange(every), R.W, every):
        for yy in range(y + 3, R.H):
            if R.get(x, yy) not in (None, 'd') and not isinstance(R.get(x, yy), tuple):
                break
            R.put(x, yy, 'b'); R.put(x + 1, yy, 'b')


def cable(R, rnd, y, span=48, sag=6):
    """Sagging cables between invisible poles, beaded with lights."""
    x = rnd.randrange(span)
    while x < R.W + span:
        for i in range(span):
            t = i / span
            yy = int(y + sag * 4 * t * (1 - t))
            if i % 4 == 0:
                R.put(x + i, yy, ('l', rnd.random() * 0.9), keep_lights=False)
            elif i % 2 == 0:
                R.put(x + i, yy, 'd', keep_lights=True)
        x += span


# ---------------------------------------------------------------- layers
def layer(W, H, seed, kind):
    """kind: 'far' | 'mid' | 'near'. Returns a Roles grid that tiles horizontally."""
    rnd = random.Random(seed)
    R = Roles(W, H)
    cfg = {
        'far': dict(hmin=int(H * 0.4), hmax=int(H * 0.92), wmin=6, wmax=15, types=['wedge'] + ['dome'] * 2 + ['crown'] * 3 + ['tree'] + ['slant'] + ['legged'] + ['spire'] + ['grid'] * 4, gap=(-4, 0)),
        'mid': dict(hmin=int(H * 0.35), hmax=int(H * 0.88), wmin=10, wmax=24, types=['crown'] * 2 + ['tree'] * 2 + ['wedge'] + ['slant'] + ['legged'] + ['hab'] * 2 + ['dome'] + ['arch'] + ['house'] * 3 + ['grid'] * 2, gap=(-6, 0)),
        'near': dict(hmin=int(H * 0.3), hmax=int(H * 0.82), wmin=16, wmax=34, types=['tree'] * 2 + ['crown'] * 2 + ['legged'] + ['slant'] + ['arch'] + ['wedge'] + ['hab'] + ['house'] * 4 + ['shop'] * 2, gap=(-6, 2)),
    }[kind]
    later = []  # houses and shops: drawn after the outlines are chopped, so they stay crisp
    x = 0
    tall_next = 0
    while x < W:
        w = rnd.randint(cfg['wmin'], cfg['wmax'])
        t = rnd.choice(cfg['types'])
        h = rnd.randint(cfg['hmin'], cfg['hmax'])
        tall_next += 1
        if tall_next >= 4 and t == 'block':
            h = min(H - 14, h + rnd.randint(14, 30)); tall_next = 0
        if t in ('house', 'shop'):
            later.append((house if t == 'house' else shop, x, w))
        elif t == 'grid':
            gridtower(R, rnd, x, w, H)
        elif t == 'block':
            block(R, rnd, x, w, h, H)
        elif t == 'stack':
            stack(R, rnd, x, w, H)
        elif t == 'hab':
            hab(R, rnd, x, w, H)
        elif t == 'mono':
            mono(R, rnd, x, w, H)
        elif t == 'tree':
            treetower(R, rnd, x, w, H)
        elif t == 'crown':
            crown(R, rnd, x, w, H)
        elif t == 'legged':
            legged(R, rnd, x, w, H)
        elif t == 'arch':
            archhall(R, rnd, x, w, H)
        elif t == 'slant':
            slant(R, rnd, x, w, H)
        elif t == 'dome':
            dome(R, rnd, x, w, H)
        elif t == 'stem':
            stem_platform(R, rnd, x, w, H)
        elif t == 'stilts':
            stilts(R, rnd, x, w, H)
        elif t == 'cant':
            cantilever(R, rnd, x, w, H)
        elif t == 'works':
            works(R, rnd, x, w, H)
        elif t == 'pod':
            pod(R, rnd, x, w, H)
        elif t == 'wedge':
            wedge(R, rnd, x, w, H)
        elif t == 'crane':
            crane(R, rnd, x + w // 2, H, rnd.randint(int(H * 0.45), int(H * 0.85)))
            w = max(6, w // 2)
        elif t == 'spire':
            spire(R, rnd, x + w // 2, H, rnd.randint(int(H * 0.55), H - 12))
            w = max(5, w // 2)
        x += w + rnd.randint(*cfg['gap'])
    # chopped outlines: slabs stepping in and out, then ragged bites, bumps and roof clutter
    # (lighter on the far layer, where detail melts into the haze)
    slice_edges(R, seed, steps=(0, 0, 2) if kind == 'far' else (-2, 0, 0, 0, 2, 2, 4), band=(4, 10))
    chop(R, seed, **{'far': dict(notch=0.08, bump=0.08, clutter=0.2, panels=0.0), 'mid': dict(notch=0.12, bump=0.14), 'near': dict(notch=0.14, bump=0.16, clutter=0.34)}[kind])
    for fn_, bx, bw in later:
        fn_(R, rnd, bx, bw, H)
    # long horizontal lines that tie the city together, and chains slung between the tall tops
    if kind == 'far':
        rail(R, rnd, int(H * 0.55), every=9, posts=0)
        chains(R, rnd, gap=(20, 70), sag=(4, 9), skip=0.4)
    elif kind == 'mid':
        deck(R, rnd, int(H * 0.58))
        chains(R, rnd, gap=(24, 84), sag=(6, 13), lanterns=True)
    else:
        rail(R, rnd, int(H * 0.7), every=6, posts=29)
        chains(R, rnd, gap=(30, 96), sag=(7, 16), skip=0.15, lanterns=True)
    # neon signs on the bigger faces
    nsigns = {'far': 1, 'mid': 3, 'near': 4}[kind]
    for _ in range(nsigns * 3):
        if nsigns <= 0:
            break
        sx = rnd.randrange(W)
        col = [y for y in range(H) if R.get(sx, y) is not None]
        if not col:
            continue
        top = col[0]
        c = rnd.choice(['', '_t', '_p', '_t', '']) if kind != 'far' else ''
        if rnd.random() < 0.6:
            g = rnd.randint(2, 4)
            sy = top + rnd.randint(4, 12)
            if sy + g * 6 + 4 < H - 4:
                neon_v(R, rnd, sx, sy, g, c); nsigns -= 1
        else:
            g = rnd.randint(2, 4)
            sy = top - rnd.randint(12, 20)
            if sy > 4:
                neon_box(R, rnd, sx - 4, sy, g, pole=top - sy - 9, c=c); nsigns -= 1
    return R


def side_structure(seed=77, W=72, H=300):
    """Tall dark foreground mass for the left edge: stacked blocks, a platform, pipes and a tall neon sign up top."""
    rnd = random.Random(seed)
    R = Roles(W, H, wrap=False)
    R.rect(0, H - 120, 46, 120, 'b'); R.rect(45, H - 120, 1, 120, 'e')
    lights(R, rnd, 2, H - 116, 40, 110, style='strips', occ=0.7)
    R.rect(0, H - 170, 34, 50, 'b'); R.rect(33, H - 170, 1, 50, 'e'); R.rect(0, H - 170, 34, 1, 'e')
    lights(R, rnd, 2, H - 166, 28, 44, style='grid', occ=0.6)
    for i in range(7):  # cantilevered platform with rounded ends
        inset = 2 if i == 0 else 1 if i in (1, 6) else 0
        R.rect(0, H - 182 + i, 62 - inset, 1, 'b')
    R.rect(0, H - 182, 60, 1, 'e')
    for xx in range(4, 58, 2):
        R.put(xx, H - 176, ('l', 0.15))
    R.rect(6, H - 205, 14, 23, 'b'); R.rect(6, H - 205, 14, 1, 'e')
    lights(R, rnd, 7, H - 203, 12, 20, style='columns', occ=0.6)
    R.rect(12, H - 232, 1, 27, 'b'); R.put(12, H - 233, 'k')
    # the tall sign: a pole off the platform carrying a long column of glyphs, ticks beside it
    R.rect(44, H - 226, 1, 44, 'b'); R.rect(42, H - 190, 5, 1, 'b')
    neon_v(R, rnd, 41, H - 284, 9)
    for (tx, ty) in [(39, H - 270), (39, H - 268), (49, H - 252), (49, H - 250), (38, H - 238)]:
        R.put(tx, ty, 'nf')
    for y in (H - 60, H - 96):  # pipes running out to the right
        for x in range(40, W):
            R.put(x, y, 'd')
        R.rect(W - 4, y - 2, 4, 5, 'b')
    neon_v(R, rnd, 36, H - 160, 4)
    return R


def pyramid(seed=9, W=400, H=176):
    """The far landmark: a colossal hazy pyramid. Lit face on the left, shade on the right, two glowing
    bands across it, a capstone light and a scatter of tiny windows."""
    rnd = random.Random(seed)
    R = Roles(W, H, wrap=False)
    cx = W // 2
    for y in range(H):
        half = int((y + 1) * (W / 2) / H)
        half -= half % 2  # stepped edges, two pixels at a time
        for x in range(cx - half, cx + half):
            R.put(x, y, 'b' if x < cx else 's')
        R.put(cx - half, y, 'e')
    R.rect(cx - 2, 0, 4, 2, 'e')
    # stepped tiers: a light ledge with a dark band under it every 16 rows, so it reads as a built structure
    for y in range(18, H - 4, 16):
        half = int((y + 1) * (W / 2) / H)
        for x in range(cx - half + 1, cx + half):
            R.put(x, y, 'e' if x < cx else 's')
            R.put(x, y + 1, 'd')
    # a darker base (the lower third sits deeper in the city's haze)
    for y in range(int(H * 0.68), H):
        half = int((y + 1) * (W / 2) / H)
        for x in range(cx - half + 1, cx + half):
            if R.get(x, y) in ('b', 's'):
                R.put(x, y, 'B' if x < cx else 'S')
    for frac, inset in ((0.2, 3), (0.58, 4)):
        y = int(H * frac)
        half = int((y + 1) * (W / 2) / H)
        for x in range(cx - half + inset, cx + half - inset):
            R.put(x, y, ('l', 0.0))
    for _ in range(300):
        y = rnd.randint(14, H - 2)
        half = int((y + 1) * (W / 2) / H) - 3
        if half > 2:
            R.put(cx + rnd.randint(-half, half), y, ('w', rnd.random() * 1.6))
    R.put(cx, 0, 'k'); R.put(cx - 1, 0, 'k')
    return R


def tower(seed=3):
    """The far landmark: a colossal stepped arcology."""
    rnd = random.Random(seed)
    W, H = 84, 236
    R = Roles(W, H, wrap=False)
    tiers = [(84, 44), (70, 40), (58, 36), (46, 32), (36, 28), (26, 22), (16, 16), (8, 10)]
    y = H
    cx = W // 2
    for w, h in tiers:
        x0 = cx - w // 2
        y0 = y - h
        R.rect(x0, y0, w, h, 'b')
        R.rect(x0, y0, 2, h, 'e')
        R.rect(x0 + w - 2, y0, 2, h, 's')
        R.rect(x0 - 1, y0, w + 2, 1, 'e')
        for ly in range(y0 + 4, y - 2, 4):
            for lx in range(x0 + 3, x0 + w - 3, 2):
                R.put(lx, ly, ('w', rnd.random() * 1.1))
        y = y0
    R.rect(cx - 1, y - 18, 2, 18, 'b')
    R.rect(cx - 1, y - 18, 1, 18, 'e')
    R.rect(cx, y - 30, 1, 12, 's')
    R.put(cx, y - 31, 'k')
    return R


# ---------------------------------------------------------------- painting
def painter(phase, depth):
    B = BASE[phase]
    if depth == 'pyramid':
        face, shade_f, rim, glow = PYR[phase]
        win = mix(glow, face, 0.45)
        beacon = B['beacon'] or rim

        def pfn(r, x, y):
            if isinstance(r, tuple):
                if r[0] == 'l':
                    return glow
                return win if r[1] < 0.22 * WIN_LIT[phase] else (face if x < 200 else shade_f)
            return {'b': face, 's': shade_f, 'e': rim, 'k': beacon, 'd': mix(shade_f, '#000000', 0.22),
                    'B': mix(face, '#000000', 0.16), 'S': mix(shade_f, '#000000', 0.2)}.get(r, face)
        return pfn
    k, dim, share = DEPTH[depth]
    body = mix(B['dark'], B['hz'], k)
    edge = mix(body, B['hz'], 0.2 if depth != 'tower' else 0.28)
    detail = mix(body, B['hz'], 0.1)
    shade = mix(body, B['dark'], 0.35)
    lit, lit2, hot = (mix(B[c], B['hz'], dim) for c in ('lit', 'lit2', 'hot'))
    glass = mix(body, '#000000', B['glass']) if B['glass'] else body
    nf, ng = (mix(c, B['hz'], dim * 0.7) for c in B['neon'])
    beacon = mix(B['beacon'], B['hz'], dim * 0.5) if B['beacon'] else edge
    thr = share * WIN_LIT[phase]
    if phase == 'golden':  # the low sun gilds the right-hand edges
        shade = mix(body, '#ffb860', 0.55 - k * 0.4)

    dark_time = phase in ('dawn', 'dusk', 'night')
    roofs = [mix(c, B['hz'], k) for c in ROOF[phase]]
    lan_on = [mix(c, B['hz'], dim * 0.5) for c in LANTERN['on']]
    lan_off = mix(LANTERN['off'], B['hz'], k)
    neon2 = {}
    for suf, (on, off) in NEON2.items():
        f, g = on if dark_time else off
        neon2['nf' + suf], neon2['ng' + suf] = mix(f, B['hz'], dim * 0.7), mix(g, B['hz'], dim * 0.7)
    teal, pink = mix('#7ae8dc', B['hz'], dim), mix('#ff8aa8', B['hz'], dim)
    table = {'b': body, 'e': edge, 'd': detail, 's': shade, 'k': beacon, 'nf': nf, 'ng': ng,
             'r1': roofs[0], 'r2': roofs[1], 're': roofs[2], **neon2}

    def fn(r, x, y):
        if isinstance(r, tuple):
            kind, v = r
            if v < thr:
                q = hsh(x, y, 3)
                if dark_time and kind == 'w' and hsh(x // 2, y // 2, 9) > 0.9:
                    return teal if hsh(x // 2, y // 2, 10) > 0.5 else pink   # the odd teal or pink room
                return hot if q > 0.97 else lit2 if q > 0.66 else lit
            return glass if kind == 'w' else body
        if r == 'lan':
            return (lan_on[1] if hsh(x, y, 12) > 0.6 else lan_on[0]) if dark_time else lan_off
        return table[r]
    return fn


def is_lit(r, phase, depth):
    B = BASE[phase]
    thr = DEPTH[depth][2] * WIN_LIT[phase]
    if isinstance(r, tuple):
        return r[1] < thr
    if is_neon(r) or r == 'lan':
        return phase in ('dawn', 'dusk', 'night')
    return r == 'k' and B['beacon'] is not None


def is_neon(r):
    return isinstance(r, str) and r[:2] in ('nf', 'ng')


def reflections(R, phase, seed, water_top, ref_cols, H=128):
    """Washed reflections: every light in the near city stretched into a soft vertical streak (longer and brighter
    for brighter lights), a faint dark mirror of the skyline that fades with depth, a glow band right under the
    shore, all broken by horizontal ripple lines. The seed shifts the ripples and jitters the streaks, so the
    four frames (seeds 1-4) shimmer. Soft values are dithered back to pixels so it still reads as pixel art."""
    import numpy as np
    rnd = random.Random(seed)
    W = R.W
    bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0
    dith = bayer[np.arange(H)[:, None] % 4, np.arange(W)[None, :] % 4]
    # 1) faint mirror of the skyline
    shade = np.zeros((H, W))
    for x in range(W):
        top = next((y for y in range(R.H) if R.get(x, y) is not None), None)
        if top is None:
            continue
        h = int((R.H - top) * 0.42)
        for y in range(min(H, h)):
            shade[y, x] = (0.8 if phase in ('day', 'golden') else 0.62) * (1 - y / max(1, h)) ** 1.2
    # 2) light streaks
    L = np.zeros((H, W))
    for y0 in range(R.H):
        for x in range(W):
            r = R.get(x, y0)
            if r is None or not is_lit(r, phase, 'near'):
                continue
            ys = int((R.H - 1 - y0) * 0.42)
            if ys >= H:
                continue
            q = hsh(x, y0, 3)
            w0 = 1.5 if q > 0.97 else 1.1 if q > 0.66 else 0.8
            n = int(3 + 11 * rnd.random() * w0)
            xx = (x + rnd.choice((-1, 0, 0, 1))) % W
            for i in range(n):  # each streak on its own (max, not sum): a column of lights doesn't pile up
                if ys + i < H:
                    L[ys + i, xx] = max(L[ys + i, xx], 0.78 * w0 * (1 - i / n) ** 1.2)
    # 3) soften: a little sideways, more downward (the washed look)
    if phase in ('day', 'golden'):
        L *= 0.55  # by day the lights are faint, so their reflections are too
    L = 0.15 * np.roll(L, 1, 1) + 0.7 * L + 0.15 * np.roll(L, -1, 1)
    for _ in range(2):
        L = 0.25 * np.vstack([L[:1], L[:-1]]) + 0.5 * L + 0.25 * np.vstack([L[1:], L[-1:]])
    # 4) glow band under the shore
    glow = np.zeros((H, W))
    for y in range(7):
        glow[y, :] = 0.38 * (1 - y / 7)
    # 5) ripple lines: most rows in every fourth (shifted per frame) break up, in short runs
    rip = np.ones((H, W))
    for y in range(H):
        if (y + seed) % 4 == 0:
            for x in range(W):
                if hsh(x // 5, y, seed) > 0.3:
                    rip[y, x] = 0.2
    L *= rip
    shade *= np.where(rip < 1, 0.4, 1.0)
    glow *= rip
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = img.load()
    dark = HEX(mix(water_top, BASE[phase]['dark'], 0.55))
    cols = [HEX(c) for c in ref_cols]
    for y in range(H):
        for x in range(W):
            v = L[y, x] + dith[y, x] * 0.12
            if v > 1.0:
                px[x, y] = cols[3] + (255,)
            elif v > 0.64:
                px[x, y] = cols[2] + (255,)
            elif v > 0.36:
                px[x, y] = cols[1] + (255,)
            elif v > 0.17:
                px[x, y] = cols[0] + (210,)
            elif glow[y, x] > dith[y, x] * 0.9 + 0.05:
                px[x, y] = cols[0] + (130,)
            elif shade[y, x] > dith[y, x]:
                px[x, y] = dark + (255,)
    if phase in ('day', 'golden'):  # sun glitter
        for _ in range(70 if phase == 'day' else 110):
            x, y = rnd.randrange(W), rnd.randint(2, 100)
            c = cols[3] if rnd.random() < 0.3 else cols[2] if rnd.random() < 0.6 else cols[1]
            for i in range(rnd.randint(1, 4)):
                px[(x + i) % W, y] = c + (255,)
    return img
