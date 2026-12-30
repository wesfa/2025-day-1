// The movements behind the exercise demos, and which movement each exercise uses.
//
// The art grid is 64x48 pixels; the floor is at y 44, so an ankle standing on it sits at FL (43). Side view faces
// right. Each movement is a function of options (the gear, a variation) that returns key poses:
//   h [x, y] hips · t torso angle (0 upright, + leaning toward where you face, -90 lying on your back head-left,
//   90 face down head-right) · c spine curve (+ arched, - rounded) · nk head nod · sg shrug
//   A / a hands (A = both): [x, y] or S(dx, dy) next to the shoulder, HP() the hip, HD() the head, CH() the chest...
//   ANG / ang arm angles [upper, fore] in degrees (0 = right, 90 = down, -90 = up) instead of hand targets
//   F / f ankles, LG / lg leg angles [thigh, shin] · EB/KB which way elbows/knees bend · FT foot angle
//   al / ll / fl limb length scales (a limb pointing at you looks short) · go gear offset · o moving objects
//   d ms to move into this key · w ms to hold it · e easing (io, out, in, lin)
export const LEN = { torso: 12, neck: 2, head: 2.6, uarm: 7, farm: 7, thigh: 9, shin: 8, foot: 3 };
export const FL = 43;

const BASE = { h: [30, 26], t: 0, c: 0, nk: 0, sg: 0, tl: 1, a: [[31, 27.5], [31, 27.5]], ang: [null, null], f: [[30, FL], [30, FL]], lg: [null, null], eb: ['down', 'down'], kb: ['fwd', 'fwd'], ft: [null, null], al: [1, 1], ll: [1, 1], fl: [1, 1], go: [0, 0], o: {}, d: 700, w: 150 };
function key(o, front) {
  const k = { ...BASE, ...(front ? { eb: ['out', 'out'], kb: ['out', 'out'] } : {}), ...o };
  if (o.A) k.a = [o.A, o.A];
  if (o.F) k.f = [o.F, o.F];
  if (o.ANG) k.ang = [o.ANG, o.ANG];
  if (o.LG) k.lg = [o.LG, o.LG];
  if (o.EB) k.eb = [o.EB, o.EB];
  if (o.KB) k.kb = [o.KB, o.KB];
  if (o.FT !== undefined) k.ft = [o.FT, o.FT];
  if (o.AL) k.al = [o.AL, o.AL];
  if (o.LL) k.ll = [o.LL, o.LL];
  if (o.FLs) k.fl = [o.FLs, o.FLs];
  for (const n of ['A', 'F', 'ANG', 'LG', 'EB', 'KB', 'FT', 'AL', 'LL', 'FLs']) delete k[n];
  return k;
}
function unreal(k) {
  for (const n of ['a', 'f']) if (k[n]) k[n] = k[n].map((q, i) => (q && q.real ? (i === 1 ? [2 * k.h[0] - q.real[0], q.real[1]] : q.real) : q));
  return k;
}
const mv = (view, keys, extra = {}) => ({ view, keys: keys.map((k) => unreal(key(k, view === 'front'))), ...extra });
const S = (dx, dy) => ({ at: 'sh', dx, dy });
const HP = (dx, dy) => ({ at: 'hip', dx, dy });
const HD = (dx, dy) => ({ at: 'head', dx, dy });
const CH = (dx = 0, dy = 0) => ({ at: 'chest', dx, dy });
const BL = (dx = 0, dy = 0) => ({ at: 'belly', dx, dy });
const KN = (i, dx = 0, dy = 0) => ({ at: 'knee', i, dx, dy });
const AK = (i, dx = 0, dy = 0) => ({ at: 'ankle', i, dx, dy });
// Front view: a plain [x, y] for the figure's left limb (index 1) is mirrored about the hips, so A: [34, 20] puts the
// hands level on both sides. M(p) marks a real spot instead (both hands on a ball, one leg crossed over the other).
const M = (cx, p) => ({ real: p });
const pair = (cx, p) => [p, { real: p }];
const swap = (k) => ({ ...k, a: k.a && [k.a[1], k.a[0]], f: k.f && [k.f[1], k.f[0]], ang: k.ang && [k.ang[1], k.ang[0]], lg: k.lg && [k.lg[1], k.lg[0]], kb: k.kb && [k.kb[1], k.kb[0]], eb: k.eb && [k.eb[1], k.eb[0]], ft: k.ft && [k.ft[1], k.ft[0]] });
const shift = (k, dx, dy) => ({ ...k, h: [k.h[0] + dx, k.h[1] + dy], ...(k.F && Array.isArray(k.F) && typeof k.F[0] === 'number' ? { F: [k.F[0] + dx, k.F[1] + dy] } : {}), ...(k.f ? { f: k.f.map((q) => (Array.isArray(q) ? [q[0] + dx, q[1] + dy] : q)) } : {}) });

function gearFor(g, x = {}) {
  if (x[g] === null) return null;
  const base = { bb: { k: 'bb' }, smith: { k: 'bb' }, ez: { k: 'ez' }, hex: { k: 'hex' }, plate: { k: 'plate' }, lm: { k: 'lm', anchor: [61, FL] }, db: { k: 'db' }, db1: { k: 'db', one: true }, kb: { k: 'kb' }, kb1: { k: 'kb', one: true }, mb: { k: 'mb' } }[g];
  if (!base && !x[g]) return null;
  return { ...(base || {}), ...(x[g] || {}) };
}
const tower = (x, y) => ({ k: 'tower', x, y });
// a back pad (incline bench, seat back) lying just behind the torso of pose k, from the hips up `len` pixels
function backPad(k, len = 13, gap = 3.2, post = true) {
  const t = (k.t || 0) * Math.PI / 180, up = [Math.sin(t), -Math.cos(t)], back = [-Math.cos(t), -Math.sin(t)];
  const a = [k.h[0] + back[0] * gap + up[0] * -1, k.h[1] + back[1] * gap + up[1] * -1];
  const b = [k.h[0] + back[0] * gap + up[0] * len, k.h[1] + back[1] * gap + up[1] * len];
  return { k: 'board', a, b, w: 3, post: post ? [Math.round(a[0] - 1), Math.round(a[1] + 1)] : null };
}
// Angle callouts (drawn by exdraw.js), each with the line under the demo that says what it's measured from
const PAD_UP = (deg, more = '') => ({ prop: 0, deg, say: `Bench at ${deg}° up from flat${more}. The dashed line is the floor (0°).` });
const PAD_DOWN = (deg, more = '') => ({ prop: 0, deg, say: `Bench tilted ${deg}° down from flat${more}. The dashed line is level (0°).` });
const KNEE = (i, deg, say, front = false) => ({ v: `kn${i}`, p: 'hip', ref: `an${i}`, deg, leg: i, front, say });
const LUNGE_SAY = 'Front knee at 90° at the bottom, between thigh and shin.';
const FRONT_KNEE = [0, 1].map((i) => KNEE(i, 90, LUNGE_SAY, true));   // walking: the legs take turns in front
const cableTo = (g, x, y, more = {}) => (g === 'cable' ? { gear: { k: 'cable', anchor: [x + 0.5, y + 0.5], ...more }, props: [tower(x, y)] } : g === 'band' ? { gear: { k: 'band', anchor: [x + 0.5, y + 0.5], ...more }, props: [{ k: 'post', x: x - 1, y: Math.min(y, 36) - 1 }] } : { gear: null, props: [] });

const STAND = { h: [30, 26], t: 2, A: S(0.6, 13.4) };
const SUP = { h: [28, 41.3], t: -90, F: [36.5, 42.5], KB: 'up', a: [[27, 41.8], [27, 41.8]], EB: 'up' };
const SUPL = { ...SUP, F: [45, 42.2], FT: -90 };
const BENCH = { k: 'bench', x0: 8, x1: 40, y: 36 };
const LIE = { h: [30, 33.5], t: -90, F: [37, 43], KB: 'up' };
const PLANK = { h: [29.2, 34.7], t: 64, A: [40, 43], F: [14, 41], FT: 55, EB: 'back' };
const PUSHB = { h: [30.9, 39.4], t: 82, A: [40, 43], F: [14, 41], FT: 55, EB: 'back' };
const ELBOWS = { h: [28.6, 38.2], t: 77, A: [47, 42.6], F: [12, 41], FT: 55, EB: 'down' };
const QUAD = { h: [24, 32.5], t: 72, A: [35.6, 43], F: [16, 42], FT: 180, KB: 'down', EB: 'back' };
const KNEEL = { h: [29.5, 32.5], t: 0, F: [21.6, 42], FT: 180, KB: 'down' };
const SEAT = { h: [23, 31.5], t: 0, F: [33, 43] };
const SEATP = { k: 'bench', x0: 12, x1: 30, y: 34 };
const SEATBACK = [SEATP, backPad({ h: [23, 31.5], t: -2 }, 15, 3.2, false)];
const FLOORSIT = { h: [22, 41], t: 0, F: [39, 42.3], FT: -90 };
const PRONE = { h: [24, 41.3], t: 90, F: [7, 42.2], FT: 180, EB: 'back' };
const WALK = (o = {}) => [
  { h: [30, 26.6], t: o.t || 2, f: [[35.5, FL], [24.5, 42.2]], ft: [-8, 45], d: 260, w: 0, e: 'lin' },
  { h: [30, 26], t: o.t || 2, f: [[30.5, FL], [31.5, 39]], ft: [0, 20], d: 260, w: 0, e: 'lin' },
  { h: [30, 26.6], t: o.t || 2, f: [[24.5, 42.2], [35.5, FL]], ft: [45, -8], d: 260, w: 0, e: 'lin' },
  { h: [30, 26], t: o.t || 2, f: [[31.5, 39], [30.5, FL]], ft: [20, 0], d: 260, w: 0, e: 'lin' },
];
const RUN = (o = {}) => {
  const t = o.t == null ? 12 : o.t, kh = o.knee || 0;
  return [
    { h: [30, 27], t, f: [[33.5, FL], [19.5, 36 - kh]], ft: [0, 40], ang: [[125, 35], [55, -35]], d: 150, w: 0, e: 'lin' },
    { h: [30, 25.2], t, f: [[23, 40.5], [36, 34 - kh]], ft: [55, 10], ang: [[95, 5], [85, -5]], d: 150, w: 0, e: 'lin' },
    { h: [30, 27], t, f: [[19.5, 36 - kh], [33.5, FL]], ft: [40, 0], ang: [[55, -35], [125, 35]], d: 150, w: 0, e: 'lin' },
    { h: [30, 25.2], t, f: [[36, 34 - kh], [23, 40.5]], ft: [10, 55], ang: [[85, -5], [95, 5]], d: 150, w: 0, e: 'lin' },
  ];
};

// ======================================================================= the movements
export const MOVES = {
  // ------------------------------------------------------------- squats
  squat(o) {
    const g = o.g;
    const hold = o.hold || ({ bb: 'back', smith: 'back', db: 'sides', db1: 'goblet', kb1: 'goblet', kb: 'front', mb: 'chest', lm: 'chest', hex: 'sides', plate: 'chest', band: 'sides' }[g] || 'fwd');
    const H = { back: S(-1.6, 0.4), front: S(3.2, 0.6), goblet: S(4.2, 5.5), oh: S(-0.8, -13.6), zercher: S(5.5, 7.5), sides: S(0.6, 13.4), fwd: S(13.4, 1), hips: HP(1.5, -2.5), chest: S(3.5, 4.5), pad: S(-0.5, -1.5) };
    const EB = hold === 'front' ? 'fwd' : hold === 'hips' ? 'back' : 'down';
    const bot = { full: [[24, 36], 38], half: [[26, 33], 26], mini: [[28.5, 29.5], 12], deep: [[25, 38.5], 30], sissy: [[28.5, 34.5], -35] }[o.depth || 'full'];
    const lift = o.bosu ? 3 : 0;
    const top = { h: [30, 26 - lift], t: 3, A: H[hold], EB, F: [30, FL - lift], w: 300 };
    const b = { h: [bot[0][0], bot[0][1] - lift], t: bot[1], A: hold === 'fwd' ? S(13.4, 3) : H[hold], EB, F: [30, FL - lift], d: o.slow ? 1500 : 900, w: o.pause ? 900 : 120 };
    if (o.depth === 'sissy') { b.F = [30, 42]; b.FT = 40; }
    let keys;
    if (o.static) keys = [{ ...b, d: 900, w: 1400 }, { ...b, h: [b.h[0], b.h[1] - 0.6], d: 900, w: 300 }];
    else if (o.jump) keys = [{ ...top, d: 500 }, b, { ...top, h: [30, 19], F: [30, 36], FT: 55, d: 240, e: 'out', w: 100 }, { ...b, h: [25.5, 33], t: 28, d: 220, w: 160 }];
    else keys = [{ ...top, d: 800 }, b];
    const gear = o.band ? { k: 'band', from: 'knee', anchor: [52, 34] } : gearFor(g, { db1: { vert: true }, kb1: { two: true }, mb: { r: 3 }, plate: { r: 3.5 }, bb: hold === 'zercher' ? { at: 'elbow' } : {}, machine: null });
    const props = [];
    if (o.box) props.push({ k: 'box', x: 16, y: 37, w: 9 });
    if (o.bosu) props.push({ k: 'bosu', x: 31 });
    if (o.wall) props.push({ k: 'wall', x: 19 });
    if (o.band) props.push({ k: 'post', x: 52, y: 30 });
    return mv('side', keys, { gear, props, rails: g === 'smith', hold: !!o.static });
  },
  wallsit() {
    const k = { h: [24.5, 34.8], t: 0, F: [33, FL], A: HP(6, 0), EB: 'down' };
    return mv('side', [{ ...k, d: 800, w: 1500 }, { ...k, h: [24.5, 34.3], d: 800, w: 200 }], { props: [{ k: 'wall', x: 20 }], hold: true, angles: [KNEE(0, 90, 'Knees at 90°, between thigh and shin: thighs level, shins straight up.')] });
  },
  pistol(o) {
    const top = { h: [30, 26], t: 4, A: S(13, 1), lg: [null, [55, 55]], F: [30, FL], w: 250 };
    const bot = { h: [25, 36.5], t: 42, A: S(13.4, 2), lg: [null, [-6, -6]], F: [30, FL], d: 1000, w: 150 };
    return mv('side', [{ ...top, d: 900 }, bot], { gear: gearFor(o.g, { db1: { vert: true } }) });
  },
  cossack() {
    const mid = { h: [31, 33], t: 0, a: pair(0, [31, 22]), f: [[40, FL], M(0, [22, FL])], d: 900, w: 0 };
    const R = { h: [36, 37.5], t: 4, a: pair(0, [33, 22]), f: [[40, FL], M(0, [22, FL])], d: 900, w: 300 };
    const L = { h: [26, 37.5], t: -4, a: pair(0, [29, 22]), f: [[40, FL], M(0, [22, FL])], d: 900, w: 300 };
    return mv('front', [R, mid, L, mid]);
  },
  // ------------------------------------------------------------- hinges
  deadlift(o) {
    const g = o.g;
    const hands = g === 'db' || g === 'db1' ? [33, 37] : g === 'kb1' || g === 'kb' ? [31.5, 35] : [32.5, 39];
    let bot = { h: [25, 33.5], t: 52, A: hands, F: [30, FL], w: 300 };
    if (o.stiff) bot = { h: [24, 29], t: 75, A: [33.5, 39], F: [30, FL], w: 300 };
    if (o.rack) bot = { h: [27, 29.5], t: 32, A: [32.5, 33.5], F: [30, FL], w: 250 };
    const lift = o.deficit ? 2 : 0;
    const top = { h: [30, 26], t: 0, A: [31.8, 27.5], F: [30, FL], d: 900, w: 250 };
    const keys = [shift({ ...bot, d: 1000 }, 0, -lift), shift(top, 0, -lift)];
    const gear = gearFor(g, { kb1: { two: true }, db1: {} });
    return mv('side', keys, { gear, props: o.deficit ? [{ k: 'pad', x: 22, y: 42, w: 16, h: 1 }] : [] });
  },
  rdl(o) {
    const g = o.g;
    const top = { h: [30, 26], t: 0, A: [31.8, 27.5], F: [30, FL], w: 250 };
    const bot = { h: [23.5, 28.5], t: 74, A: g === 'db' || g === 'db1' || g === 'kb1' ? [33.5, 36] : [33.5, 37.5], F: [30, FL], d: 1100, w: 150 };
    if (o.single) {
      const t2 = { ...top, lg: [null, [92, 92]], f: [[30, FL], null] };
      const b2 = { h: [27, 28], t: 80, A: S(0.5, 13.3), lg: [null, [172, 172]], f: [[30, FL], null], d: 1200, w: 150 };
      return mv('side', [{ ...t2, d: 900 }, b2], { gear: gearFor(g, { kb1: {}, bb: {} }) });
    }
    return mv('side', [{ ...top, d: 900 }, bot], { gear: gearFor(g, { kb1: { two: true } }), rails: g === 'smith' });
  },
  goodmorning(o) {
    const top = { h: [30, 26], t: 2, A: S(-1.6, 0.4), F: [30, FL], w: 250 };
    const bot = { h: [24.5, 27], t: 80, A: S(-1.6, 0.4), F: [30, FL], d: 1100, w: 150 };
    return mv('side', [{ ...top, d: 900 }, bot], { gear: gearFor(o.g === 'none' ? 'bb' : o.g) });
  },
  backext(o) {
    const legs = { h: [31, 25.5], F: [19.5, 37], FT: 140, KB: 'up' };
    const props = [{ k: 'board', a: [30.5, 30.5], b: [37, 24], w: 3, post: [33, 29] }, { k: 'board', a: [16, 40.5], b: [22, 37], w: 2, post: [18, 39] }];
    const hands = o.g === 'plate' || o.g === 'db1' ? CH(0.5, 0) : CH(0, 0);
    return mv('side', [{ ...legs, t: 140, A: hands, EB: 'up', d: 1000, w: 200 }, { ...legs, t: 48, A: hands, EB: 'down', d: 900, w: 250 }], { props, gear: o.g === 'plate' ? { k: 'plate', at: 'chest', r: 3 } : o.g === 'db1' ? { k: 'db', one: true } : null, angles: [{ v: 'an0', p: 'hip', deg: 45, say: 'A 45° bench: your legs sit 45° up from the floor. The dashed line is the floor (0°).' }] });
  },
  revhyper() {
    const body = { h: [26, 24], t: 90, A: [42, 27], EB: 'down' };
    const props = [{ k: 'board', a: [25, 27], b: [43, 27], w: 2, post: [34, 28] }];
    return mv('side', [{ ...body, LG: [96, 96], d: 900, w: 150 }, { ...body, LG: [178, 178], d: 700, w: 250 }], { props });
  },
  pullthrough(o) {
    const top = { h: [30, 26], t: -3, A: [33, 30], F: [30, FL], w: 250 };
    const bot = { h: [24, 28.5], t: 70, A: [27.5, 37], F: [30, FL], d: 1000, w: 150 };
    const c = cableTo(o.g === 'band' ? 'band' : 'cable', 6, 41);
    return mv('side', [{ ...top, d: 900 }, bot], { gear: c.gear, props: c.props });
  },
  swing(o) {
    const bot = { h: [24.5, 29.5], t: 62, A: [27, 36], F: [30, FL], d: 450, w: 60 };
    const top = { h: [30, 26], t: -4, ANG: [-5, -5], F: [30, FL], d: 380, e: 'out', w: 120 };
    const one = o.one || o.g === 'kb1' && o.one;
    const k = [bot, top].map((x) => (one ? { ...x, ang: [x.ANG || null, [92, 92]], a: [x.A || [0, 0], S(0.6, 13.4)], ANG: undefined, A: undefined } : x));
    return mv('side', k, { gear: { k: 'kb', dir: 'arm', two: !one, one } });
  },
  // ------------------------------------------------------------- lunges and steps
  lunge(o) {
    const g = o.g;
    const hold = o.hold || ({ bb: 'back', smith: 'back', db: 'sides', db1: 'goblet', kb1: 'goblet', mb: 'chest', none: 'hips' }[g] || 'hips');
    const H = { back: S(-1.6, 0.4), sides: S(0.6, 13.4), goblet: S(4.2, 5.5), hips: HP(1.5, -2.5), chest: S(3.5, 4.5) };
    const EB = hold === 'hips' ? 'back' : 'down';
    const kb = ['fwd', 'down'];
    const top = { h: [27, 29.5], t: 3, A: H[hold], EB, f: [[37, FL], [18, 41.8]], ft: [null, 55], kb, w: 200 };
    const bot = { h: [28.4, 34.6], t: 4, A: H[hold], EB, f: [[37, FL], [18, 41.8]], ft: [null, 55], kb, d: 900, w: 150 };
    const gear = gearFor(g, { db1: { vert: true }, kb1: { two: true } });
    const props = [];
    let keys;
    if (o.kind === 'fwd') keys = [{ h: [30, 26], t: 2, A: H[hold], EB, F: [30, FL], d: 800, w: 250 }, { h: [37.5, 34.3], t: 4, A: H[hold], EB, f: [[46, FL], [30, 41.8]], ft: [null, 60], kb, d: 650, w: 150 }];
    else if (o.kind === 'rev') keys = [{ h: [30, 26], t: 2, A: H[hold], EB, F: [30, FL], d: 800, w: 250 }, { h: [21.7, 34.3], t: 4, A: H[hold], EB, f: [[30, FL], [13, 41.8]], ft: [null, 60], kb, d: 750, w: 150 }];
    else if (o.kind === 'walk') {
      keys = [{ ...bot, d: 600 }, { ...top, h: [29, 27], f: [[33, FL], [27, 40.5]], ft: [null, 40], d: 500, w: 0 }, swap({ ...key(bot), d: 600 }), swap({ ...key({ ...top, h: [29, 27], f: [[33, FL], [27, 40.5]], ft: [null, 40] }), d: 500, w: 0 })];
      return mv('side', keys, { gear, scroll: 9, angles: FRONT_KNEE });
    } else if (o.kind === 'bulg') {
      props.push({ k: 'bench', x0: 4, x1: 17, y: 35 });
      keys = [{ h: [27, 28.5], t: 6, A: H[hold], EB, f: [[36, FL], [15, 33.8]], ft: [null, 160], kb, d: 800, w: 200 }, { h: [27.5, 34.5], t: 14, A: H[hold], EB, f: [[36, FL], [15, 33.8]], ft: [null, 160], kb, d: 900, w: 150 }];
    } else if (o.kind === 'jump') {
      keys = [{ ...bot, d: 260, w: 120 }, { ...top, h: [28, 22], f: [[33, 37], [24, 36]], ft: [40, 50], d: 220, e: 'out', w: 60 }, swap({ ...key(bot), d: 220, w: 120 }), swap({ ...key({ ...top, h: [28, 22], f: [[33, 37], [24, 36]], ft: [40, 50] }), d: 220, e: 'out', w: 60 })];
      return mv('side', keys, {});
    } else if (o.kind === 'deficit') {
      props.push({ k: 'pad', x: 32, y: 41, w: 10, h: 2 });
      keys = [{ h: [30, 24], t: 2, A: H[hold], EB, F: [37, 40], d: 800, w: 250 }, { h: [26.9, 33.5], t: 6, A: H[hold], EB, f: [[37, 40], [17, 41.8]], ft: [null, 60], kb, d: 800, w: 150 }];
      keys[0].f = [[37, 40], [36, 40]];
    } else if (o.kind === 'twist') {
      keys = [{ ...bot, ang: [[175, 175], [-5, -5]], d: 600 }, { ...top, d: 500, w: 0 }, swap({ ...key({ ...bot, ang: [[175, 175], [-5, -5]] }), d: 600 }), swap({ ...key(top), d: 500, w: 0 })];
      return mv('side', keys, { scroll: 9 });
    } else keys = [{ ...top, d: 800 }, bot];
    return mv('side', keys, { gear, props, rails: g === 'smith', angles: [KNEE(0, 90, LUNGE_SAY)] });
  },
  stepup(o) {
    const g = o.g;
    const H = g === 'bb' ? S(-1.6, 0.4) : g === 'db' ? S(0.6, 13.4) : g === 'db1' ? S(4.2, 5.5) : HP(1.5, -2.5);
    const EB = g === 'none' || !g ? 'back' : 'down';
    const props = [{ k: 'box', x: 33, y: 35, w: 14 }];
    const low = { h: [30, 29], t: 12, A: H, EB, f: [[38, 34], [26, FL]], w: 200 };
    const high = { h: [38, 18.5], t: 2, A: H, EB, f: [[38, 34], o.knee ? [42, 26] : [39, 34]], ft: [null, o.knee ? 30 : 0], d: 800, w: 250 };
    return mv('side', [{ ...low, d: 900 }, high], { props, gear: gearFor(g, { db1: { vert: true } }) });
  },
  stepdown() {
    const props = [{ k: 'box', x: 16, y: 35, w: 16 }];
    const up = { h: [26.5, 18.5], t: 2, A: S(10, 4), f: [[26, 34], [31, 34]], w: 300 };
    const down = { h: [25, 25.5], t: 18, A: S(12, 4), f: [[26, 34], [36, 42]], ft: [null, 0], d: 1600, w: 150 };
    return mv('side', [{ ...up, d: 700 }, down], { props });
  },
  latstep() {
    const cx = 31;
    const props = [{ k: 'box', x: 34, y: 37, w: 13 }];
    const low = { h: [31, 28], t: -6, a: pair(cx, [31, 24]), f: [[38, 36], M(cx, [27, FL])], kb: ['out', 'out'], w: 200 };
    const high = { h: [37, 20.5], t: 0, a: pair(37, [37, 24]), f: [[38, 36], M(37, [35, 36])], kb: ['out', 'out'], d: 800, w: 250 };
    return mv('front', [{ ...low, d: 900 }, high], { props });
  },
  latlunge(o) {
    const cx = 31;
    const mid = { h: [31, 30], t: 0, a: pair(31, [31, 23]), f: [[38, FL], M(31, [24, FL])], w: 200 };
    const R = { h: [37, 36], t: 6, a: pair(37, [34, 25]), f: [[44, FL], M(37, [19, FL])], d: 800, w: 150 };
    const L = { h: [25, 36], t: -6, a: pair(25, [28, 25]), f: [[43, FL], M(25, [18, FL])], d: 800, w: 150 };
    if (o.curtsy) {
      const C = { h: [33, 36], t: 0, a: pair(33, [33, 23]), f: [[38, FL], [2 * 33 - 39, 42]], d: 800, w: 150 };
      return mv('front', [{ h: [31, 26], a: pair(31, [31, 23]), f: [[34, FL], M(31, [28, FL])], d: 700, w: 250 }, C], { gear: gearFor(o.g, { db: {} }) });
    }
    return mv('front', [{ ...mid, d: 800 }, R, { ...mid }, L], { gear: gearFor(o.g, { db1: { k: 'db', one: false } }) });
  },
  // ------------------------------------------------------------- calves and shins
  calf(o) {
    const g = o.g;
    const H = g === 'bb' || g === 'smith' || g === 'machine' ? S(-1.6, 0.4) : g === 'db' ? S(0.6, 13.4) : g === 'db1' ? S(0.6, 13.4) : S(11, 2);
    if (o.seated) {
      const s = { ...SEAT, A: KN(0, 0, -2) };
      return mv('side', [{ ...s, F: [33, FL], FT: -10, d: 800, w: 200 }, { ...s, F: [33.5, 40], FT: 45, d: 600, w: 300 }], { props: [SEATP], gear: { k: 'plate', at: 'knee', r: 3.5 } });
    }
    if (o.press) {
      const lp = { h: [19, 36], t: -55, A: HP(-2, -1), F: [31.5, 25], KB: 'up' };
      return mv('side', [{ ...lp, FT: -110, d: 800, w: 200 }, { ...lp, FT: -55, d: 600, w: 300 }], { props: [{ k: 'board', a: [14, 39], b: [6, 24], w: 2 }, { k: 'bench', x0: 12, x1: 22, y: 38 }], gear: { k: 'platform' } });
    }
    if (o.donkey) {
      const dk = { h: [25, 25], t: 85, A: [40, 26.5], EB: 'down' };
      return mv('side', [{ ...dk, F: [29.5, 40], FT: -20, d: 800, w: 200 }, { ...dk, h: [25, 21.5], F: [29.5, 36.5], FT: 45, d: 600, w: 300 }], { props: [{ k: 'box', x: 26, y: 41, w: 12 }, { k: 'box', x: 38, y: 27, w: 8 }] });
    }
    const props = [{ k: 'box', x: 26, y: 41, w: 12 }];
    const one = o.single;
    const lo = { h: [30, 23], t: 2, A: H, EB: g === 'bb' || g === 'smith' ? 'down' : 'down', f: [[29.5, 40], one ? [25, 33] : [29.5, 40]], ft: [-20, one ? null : -20], w: 200 };
    const hi = { ...lo, h: [30, 19.5], f: [[29.5, 36.5], one ? [25, 29.5] : [29.5, 36.5]], ft: [45, one ? null : 45], d: 600, w: 300 };
    if (o.ecc) return mv('side', [{ ...hi, d: 500, w: 200 }, { ...lo, ft: [-35, null], h: [30, 23.6], d: 2000, w: 200 }], { props });
    return mv('side', [{ ...lo, d: 800 }, hi], { props, gear: gearFor(g, { db1: { one: true }, machine: null }), rails: g === 'smith' });
  },
  tib() {
    const k = { h: [27, 26.3], t: -8, A: HP(1, 2), F: [36, FL] };
    return mv('side', [{ ...k, FT: 0, d: 700, w: 150 }, { ...k, FT: -35, d: 500, w: 250 }], { props: [{ k: 'wall', x: 22 }] });
  },
  // ------------------------------------------------------------- bridges and hip thrusts
  bridge(o) {
    const down = { h: [27, 41.3], t: -90, F: [36.5, 42.5], KB: 'up', a: [[29, 42.2], [29, 42.2]], EB: 'up', w: 200 };
    const up = { h: [28.4, 36.9], t: -110, F: [36.5, 42.5], KB: 'up', a: [[29, 42.2], [29, 42.2]], EB: 'up', d: 700, w: 400 };
    const g = o.g;
    const gear = g === 'bb' ? { k: 'bb', at: 'hip', go: [0, -4.5], r: 3.5 } : g === 'db1' || g === 'db' ? { k: 'db', one: true, at: 'hip' } : g === 'band' ? { k: 'loop', between: 'knee' } : null;
    if (g === 'bb' || g === 'db' || g === 'db1') { down.A = HP(1, -2.5); up.A = HP(1, -2.5); }
    if (o.single) { down.lg = [null, [-28, -28]]; up.lg = [null, [-22, -22]]; down.f = [[36.5, 42.5], null]; up.f = [[36.5, 42.5], null]; }
    if (o.march) return mv('side', [{ ...up, d: 700, w: 200 }, { ...up, lg: [null, [-75, 5]], f: [[36.5, 42.5], null], d: 400, w: 300 }, { ...up, d: 400, w: 200 }, { ...up, lg: [[-75, 5], null], f: [null, [36.5, 42.5]], d: 400, w: 300 }], { gear });
    if (o.frog) { down.F = [33.5, 42.5]; up.F = [33.5, 42.5]; up.h = [27.6, 37.5]; up.t = -106; }
    return mv('side', [{ ...down, d: 700 }, up], { gear });
  },
  thrust(o) {
    const g = o.g;
    const props = [{ k: 'bench', x0: 2, x1: 15, y: 37 }];
    const down = { h: [24, 40.5], t: -70, F: [35, 42.5], KB: 'up', A: HP(1, -2.5), w: 200 };
    const up = { h: [26, 34.3], t: -92, F: [35, 42.5], KB: 'up', A: HP(1, -2.5), d: 700, w: 400 };
    if (o.single) { down.lg = [null, [-35, -35]]; up.lg = [null, [-8, -8]]; down.f = [[35, 42.5], null]; up.f = [[35, 42.5], null]; down.A = [9, 36]; up.A = [9, 36]; }
    const gear = g === 'bb' || g === 'machine' ? { k: 'bb', at: 'hip', go: [0, -4.5], r: 3.5 } : g === 'db' || g === 'db1' ? { k: 'db', one: true, at: 'hip', go: [0, -3] } : null;
    if (!gear && !o.single) { down.A = [12, 36]; up.A = [12, 36]; }
    return mv('side', [{ ...down, d: 700 }, up], { props, gear, angles: [KNEE(0, 90, 'Knees at 90° at the top, between thigh and shin: shins straight up.')] });
  },
  // ------------------------------------------------------------- leg machines
  legext(o) {
    const s = { h: [24, 31], t: -10, A: HP(-1, 2.5), KB: 'up' };
    const one = o.single;
    const lo = { ...s, f: [[33.5, 39.5], [33.5, 39.5]], w: 200 };
    const hi = { ...s, f: [[40.3, 28], one ? [33.5, 39.5] : [40.3, 28]], d: 700, w: 350 };
    return mv('side', [{ ...lo, d: 800 }, hi], { props: [{ k: 'board', a: [16, 33], b: [30, 33], w: 2, post: [22, 34] }, { k: 'board', a: [16, 33], b: [13, 15], w: 2 }], gear: { k: 'roller', at: 'ankle' } });
  },
  legcurl(o) {
    if (o.kind === 'seated') {
      const s = { h: [22, 31], t: -12, A: HP(-1, 2.5), KB: 'up' };
      return mv('side', [{ ...s, F: [38.5, 31], FT: -40, d: 900, w: 200 }, { ...s, F: [31, 40.5], d: 700, w: 350 }], { props: [{ k: 'board', a: [14, 33], b: [28, 33], w: 2, post: [20, 34] }, { k: 'board', a: [14, 33], b: [11, 15], w: 2 }, { k: 'pad', x: 25, y: 26, w: 7, h: 2 }], gear: { k: 'roller', at: 'ankle', go: [-1, 3] } });
    }
    if (o.kind === 'standing') {
      const s = { h: [30, 26], t: 8, A: [40, 23], EB: 'down', f: [null, [30, FL]] };
      return mv('side', [{ ...s, lg: [[93, 93], null], d: 800, w: 200 }, { ...s, lg: [[100, 200], null], d: 600, w: 300 }], { props: [{ k: 'post', x: 40, y: 20 }], gear: { k: 'roller', at: 'ankle', go: [-2, 0] } });
    }
    if (o.kind === 'floor') {
      const p = { ...PRONE, A: S(10, 5) };
      return mv('side', [{ ...p, F: [7, 42.2], d: 800, w: 200 }, { ...p, F: [17.5, 33], d: 700, w: 300 }], { gear: o.g === 'band' ? { k: 'band', from: 'ankle', anchor: [2, 40] } : null, props: o.g === 'band' ? [{ k: 'post', x: 1, y: 37 }] : [] });
    }
    if (o.kind === 'slider') {
      const a = { h: [27, 36], t: -100, F: [43, 42.5], FT: -60, KB: 'up', a: [[20, 42.6], [20, 42.6]], w: 200 };
      const b = { h: [28.5, 33.5], t: -116, F: [36.5, 42.5], KB: 'up', a: [[20, 42.6], [20, 42.6]], d: 700, w: 250 };
      return mv('side', [{ ...a, d: 800 }, b], {});
    }
    const p = { h: [22, 32.5], t: 90, A: [42, 35.5], EB: 'down', KB: 'down' };
    const g = o.g === 'db' || o.g === 'db1' ? { k: 'db', one: true, at: 'ankle', go: [-1, -1] } : { k: 'roller', at: 'ankle', go: [-1, -3] };
    return mv('side', [{ ...p, F: [5, 33], FT: 180, d: 800, w: 200 }, { ...p, F: [16.5, 23], d: 700, w: 300 }], { props: [{ k: 'bench', x0: 8, x1: 44, y: 35 }], gear: g });
  },
  nordic(o) {
    const up = { ...KNEEL, h: [28.5, 33.5], A: S(3, 6), w: 200 };
    const dn = { ...KNEEL, h: o.reverse ? [22.5, 35.5] : [35.7, 37], t: o.reverse ? -40 : 54, A: o.reverse ? HP(2, 1) : S(10, 7), d: o.reverse ? 1400 : 2200, w: 150 };
    up.F = dn.F = [20.5, 42.5];
    const props = o.ghd ? [{ k: 'board', a: [24, 41], b: [32, 38], w: 2 }] : [];
    return mv('side', [{ ...up, d: 700 }, dn], { props, gear: o.reverse ? null : { k: 'roller', at: 'ankle', go: [-1, -2] } });
  },
  legpress(o) {
    const lp = { h: [19, 36], t: -55, A: HP(-2, -1), KB: 'up' };
    const props = [{ k: 'board', a: [14, 39], b: [6, 24], w: 2 }, { k: 'bench', x0: 12, x1: 22, y: 38 }];
    const one = o.single;
    return mv('side', [{ ...lp, f: [[27.5, 29.5], one ? [25, 34] : [27.5, 29.5]], FT: -60, d: 800, w: 200 }, { ...lp, f: [[31.5, 25], one ? [25, 34] : [31.5, 25]], FT: -60, d: 800, w: 250 }], { props, gear: { k: 'platform' } });
  },
  abduct(o) {
    const s = { h: [31, 34], t: 0, a: pair(31, [36, 31]), LL: 0.62, kb: ['out', 'out'] };
    const closed = { ...s, F: [33.5, 41.5], w: 200 };
    const open = { ...s, F: [40, 41.5], d: 700, w: 300 };
    const props = [{ k: 'pad', x: 23, y: 34, w: 17, h: 2 }];
    return mv('front', o.add ? [{ ...open, d: 800 }, { ...closed, d: 700 }] : [{ ...closed, d: 800 }, open], { props });
  },
  hipcable(o) {
    const s = { h: [31, 26], t: 0, a: [HP(3, -3), M(31, [20, 22])], f: [null, M(31, [29, FL])] };
    const restL = o.add ? [70, 70] : [95, 95], outL = o.add ? [100, 100] : [60, 60];
    const anchor = o.add ? [57.5, 41.5] : [5.5, 41.5];
    return mv('front', [{ ...s, lg: [restL, null], d: 800, w: 200 }, { ...s, lg: [outL, null], d: 600, w: 300 }], { props: [tower(o.add ? 57 : 5, 41)], gear: o.g === 'band' ? { k: 'band', from: 'ankle', one: true, anchor } : { k: 'cable', from: 'ankle', one: true, anchor } });
  },
  sidelying(o) {
    // lying on your side, seen from the front: head on the left; leg/arm 0 is the top one
    const s = { h: [34, 38.5], t: -90, a: [HP(1, -4), [0, 0]], ang: [null, [2, 2]], eb: ['up', 'up'], kb: ['up', 'up'] };
    if (o.clam) {
      const c = { ...s, LL: 0.85, f: [null, M(0, [47, 42])] };
      return mv('front', [{ ...c, lg: [[28, -22], null], d: 800, w: 200 }, { ...c, lg: [[-20, 32], null], d: 600, w: 300 }], { gear: o.g === 'band' ? { k: 'loop', between: 'knee' } : null });
    }
    const st = { ...s, f: [null, M(0, [51, 42.2])] };
    return mv('front', [{ ...st, lg: [[3, 3], null], d: 800, w: 200 }, { ...st, lg: [[-30, -30], null], d: 600, w: 300 }]);
  },
  glutekick(o) {
    if (o.quad) {
      const q = { ...QUAD };
      if (o.hydrant) return mv('side', [{ ...q, lg: [[92, 180], null], f: [null, [16, 42.5]], d: 800, w: 200 }, { ...q, lg: [[130, 175], null], ll: [0.6, 1], f: [null, [16, 42.5]], d: 600, w: 300 }]);
      return mv('side', [{ ...q, lg: [[92, 180], null], f: [null, [16, 42.5]], d: 800, w: 200 }, { ...q, lg: [[178, 268], null], f: [null, [16, 42.5]], d: 600, w: 300 }]);
    }
    const s = { h: [30, 26], t: 15, A: [49, 24], EB: 'down', f: [null, [30, FL]] };
    const c = cableTo(o.g === 'band' ? 'band' : 'cable', 52, 41, { from: 'ankle', one: true });
    return mv('side', [{ ...s, lg: [[95, 95], null], d: 800, w: 200 }, { ...s, lg: [[145, 145], null], d: 600, w: 300 }], { props: c.props, gear: c.gear });
  },
  bandwalk(o) {
    const base = { h: [31, 31], t: 0, a: pair(31, [36, 30]) };
    const k0 = { ...base, f: [[34, FL], M(31, [28, FL])], d: 300, w: 60 };
    const k1 = { ...base, h: [32, 31], f: [[39, FL], M(32, [28, FL])], d: 300, w: 60 };
    const back = o.monster ? { ...k0, t: 0 } : k0;
    return mv('front', [back, k1], { gear: { k: 'loop', between: o.knees ? 'knee' : 'ankle' }, scroll: 14 });
  },
  hiphike() {
    const props = [{ k: 'box', x: 30, y: 39, w: 12 }];
    const a = { h: [31, 21], t: 0, a: pair(31, [36, 30]), f: [[33, 38], M(31, [26, 41])], w: 200 };
    const b = { ...a, t: -6, h: [31, 22], f: [[33, 38], M(31, [26, 43])], d: 600, w: 200 };
    const c = { ...a, t: 6, h: [31, 20.5], f: [[33, 38], M(31, [26, 38])], d: 600, w: 300 };
    return mv('front', [{ ...a, d: 500 }, b, c], { props });
  },
  // ------------------------------------------------------------- pressing
  bench(o) {
    const g = o.g;
    let body = { ...LIE }, props = [BENCH], top = [19.5, 20.3], bot = [21.5, 29];
    if (o.kind === 'incline') { body = { h: [29, 32.5], t: -60, F: [37, FL], KB: 'up' }; props = [backPad(body, 14), { k: 'bench', x0: 24, x1: 33, y: 35 }]; top = [20, 13]; bot = [22.5, 22.5]; }
    if (o.kind === 'decline') { body = { h: [28, 30.5], t: -110, F: [37, 35], KB: 'up' }; props = [backPad(body, 16, 3.2, false), { k: 'post', x: 22, y: 34 }, { k: 'pad', x: 36, y: 37, w: 3, h: 2 }]; top = [17.5, 21]; bot = [20, 30]; }
    if (o.kind === 'floor') { body = { h: [30, 41.3], t: -90, F: [37, 42.5], KB: 'up' }; props = []; top = [19, 28]; bot = [20.5, 35.5]; }
    if (o.kind === 'larsen') { body = { ...LIE, F: [46, 33], FT: -60 }; }
    if (o.kind === 'jm') bot = [17.5, 27.5];
    const EB = o.kind === 'jm' ? 'fwd' : 'down';
    const one = g === 'db1';
    const k0 = { ...body, A: top, EB, w: 200 };
    const k1 = { ...body, A: bot, EB, d: o.slow ? 1400 : 900, w: o.pause ? 800 : 120 };
    if (one) { k0.a = [top, [21, 35]]; k1.a = [bot, [21, 35]]; }
    if (o.squeeze || o.neutral) { k0.go = [0, 0]; }
    const gear = gearFor(g, { db: { vert: !!o.neutral }, db1: {}, machine: null });
    const angles = o.kind === 'incline' ? [PAD_UP(30)] : o.kind === 'decline' ? [PAD_DOWN(20, ', head end low')] : undefined;
    return mv('side', [{ ...k0, d: 700 }, k1], { props, gear, rails: g === 'smith' || g === 'machine' && o.smith, angles });
  },
  chestpress(o) {
    if (o.standing) {
      const c = cableTo(o.g === 'band' ? 'band' : 'cable', 5, 16);
      const s = { h: [30, 26], t: 8, f: [[35, FL], [24, 42]], ft: [null, 45] };
      return mv('side', [{ ...s, A: S(4.5, 3), d: 800, w: 200 }, { ...s, A: S(13.4, 1.5), d: 600, w: 300 }], { props: c.props, gear: c.gear });
    }
    if (o.lm) {
      const s = { h: [30, 26], t: 8, f: [[34, FL], [24, 42]], ft: [null, 45] };
      return mv('side', [{ ...s, A: S(4, 4), d: 800, w: 200 }, { ...s, A: S(11.5, -6.5), d: 650, w: 300 }], { gear: { k: 'lm', anchor: [62, FL] } });
    }
    if (o.svend) {
      return mv('side', [{ ...STAND, A: S(4, 5.5), d: 800, w: 200 }, { ...STAND, A: S(13.4, 4.5), d: 700, w: 400 }], { gear: { k: 'plate', r: 3.5 } });
    }
    const s = { h: [17, 31.5], t: -6, F: [26, FL] };
    const y = o.incline ? 15 : 21;
    return mv('side', [{ ...s, A: [22, y], EB: 'down', d: 800, w: 200 }, { ...s, A: [29, y - (o.incline ? 4 : 0)], EB: 'down', d: 700, w: 300 }], { props: [{ k: 'bench', x0: 10, x1: 26, y: 34 }, { k: 'board', a: [12, 34], b: [10, 15], w: 2 }], gear: { k: 'handle' } });
  },
  fly(o) {
    // seen from the front (standing) or from above (lying on a bench)
    const cx = 31;
    if (o.lying) {
      const body = { h: [31, 31], t: 0, f: [[34, 45], M(31, [34, 45])] };
      const k0 = { ...body, a: pair(31, [32.5, 19]), AL: 0.6, w: 200 };
      const k1 = { ...body, ANG: [2, -4], d: 1000, w: 150 };
      return mv('front', [{ ...k0, d: 900 }, k1], { props: [{ k: 'pad', x: 25, y: 4, w: 12, h: 34 }], gear: { k: 'db', vert: true }, nofloor: true, notes: o.notes });
    }
    if (o.deck || o.reverse) {
      const s = { h: [31, 32], t: 0, F: [34, FL], LL: 0.62 };
      const open = { ...s, ANG: [0, -88], d: 800, w: 200 };
      const shut = { ...s, a: pair(31, [33, 14]), AL: 0.6, EB: 'down', d: 700, w: 300 };
      return mv('front', o.reverse ? [{ ...shut, d: 800 }, { ...s, ANG: [0, 2], d: 700, w: 300 }] : [open, shut], { props: [{ k: 'pad', x: 26, y: 8, w: 10, h: 26 }] });
    }
    const hy = o.dir === 'down' ? 7 : o.dir === 'up' ? 40 : 17;
    const towers = [tower(4, hy), tower(58, hy)];
    const anchor = [[58.5, hy + 0.5], [4.5, hy + 0.5]];
    const s = { h: [31, 26], t: 0, f: [[34, FL], M(31, [28, FL])] };
    const wide = { ...s, a: pair(31, [47, o.dir === 'down' ? 9 : o.dir === 'up' ? 31 : 16]), EB: 'down', d: 800, w: 200 };
    const close = { ...s, a: pair(31, [33, o.dir === 'down' ? 29 : o.dir === 'up' ? 11 : 20]), AL: 0.65, EB: 'down', d: 700, w: 300 };
    if (o.rear) { const k0 = { ...s, a: [[27, 16], M(31, [35, 16])], AL: 0.7, d: 800, w: 200 }; const k1 = { ...s, ANG: [0, 0], d: 700, w: 300 }; return mv('front', [k0, k1], { props: towers, gear: o.g === 'band' ? { k: 'band', anchor } : { k: 'cable', anchor: [[4.5, hy + 0.5], [58.5, hy + 0.5]] } }); }
    return mv('front', [wide, close], { props: o.g === 'band' ? [] : towers, gear: o.g === 'band' ? { k: 'band', anchor: [[60, hy], [2, hy]] } : { k: 'cable', anchor } });
  },
  pushup(o) {
    const k = o.kind;
    let top = { ...PLANK }, bot = { ...PUSHB }, props = [], gear = null;
    if (k === 'knee') { top = { h: [30.2, 36.9], t: 53, A: [40, 43], F: [16.5, 38], KB: 'down', EB: 'back' }; bot = { ...top, h: [31.8, 40.5], t: 78 }; }
    if (k === 'incline') { props = [{ k: 'box', x: 36, y: 34, w: 12 }]; top = { h: [32.3, 29.7], t: 43.8, A: [41, 33.5], F: [20.5, 42], FT: 60, EB: 'back' }; bot = { ...top, h: [35.7, 34.4], t: 63.3 }; }
    if (k === 'decline') { props = [{ k: 'box', x: 4, y: 34, w: 11 }]; top = { h: [28.9, 30.9], t: 82.9, A: [40, 43], F: [12, 33], FT: 90, EB: 'back' }; bot = { ...top, h: [28.8, 35.9], t: 99.9 }; }
    if (k === 'wall') { props = [{ k: 'wall', x: 50, side: 'right' }]; top = { h: [28.8, 28.9], t: 34.2, A: [49, 19], F: [19.2, FL], FT: 20, EB: 'down' }; bot = { ...top, h: [30.3, 30.1], t: 40.7 }; }
    if (k === 'pike') { top = { h: [31, 26.5], t: 110, A: [42, 43], F: [26, FL], EB: 'back' }; bot = { ...top, t: 140 }; }
    if (k === 'fepike') { props = [{ k: 'box', x: 12, y: 34, w: 11 }]; top = { h: [30, 21.5], t: 150, A: [38.5, 43], F: [20, 33], FT: 90, EB: 'back' }; bot = { ...top, h: [30.5, 22.5], t: 172 }; }
    if (k === 'hspu' || k === 'handstand') {
      props = [{ k: 'wall', x: 46, side: 'right' }];
      top = { h: [35.6, 17.5], t: 178, A: [36, 43], LG: [-80, -80], EB: 'back' }; bot = { ...top, h: [36, 25], t: 178 };
      if (k === 'handstand') return mv('side', [{ ...top, d: 900, w: 1400 }, { ...top, h: [35.8, 17.2], d: 900, w: 200 }], { props, hold: true });
    }
    if (k === 'planche') { top = { h: [27.5, 35.6], t: 69, A: [33, 43], F: [12, 42], FT: 75, EB: 'back' }; bot = { ...top, h: [29.2, 39.4], t: 82 }; }
    if (k === 'ring') { top = { ...PLANK, A: [40, 38], h: [29.2, 31] , t: 70 }; bot = { ...top, h: [31, 35.5], t: 85 }; gear = { k: 'strap', anchor: [[40, 0], [40, 0]] }; }
    if (k === 'band') gear = { k: 'band', to: 'back' };
    const keys = [{ ...top, d: 700, w: 200 }, { ...bot, d: 800, w: 120 }];
    if (k === 'clap') keys.push({ ...top, h: [29.5, 30.5], t: 58, A: CH(1, 0), d: 240, e: 'out', w: 80 }, { ...bot, h: [30.5, 37.5], t: 76, d: 220, w: 150 });
    if (k === 'spider') keys[1] = { ...bot, lg: [[-15, 150], null], f: [null, [14, 42]], d: 800, w: 150 }, keys.push({ ...top, d: 700, w: 200 }, { ...bot, lg: [null, [-15, 150]], f: [[14, 42], null], d: 800, w: 150 });
    if (k === 'hindu') return mv('side', [{ h: [30, 27.5], t: 120, A: [42, 43], F: [24, FL], EB: 'back', d: 700, w: 200 }, { h: [30.5, 38.5], t: 92, A: [42, 43], F: [20, 42], FT: 70, EB: 'back', d: 600, w: 0 }, { h: [29, 40.5], t: 42, c: 1.5, A: [42, 43], F: [14, 42], FT: 150, EB: 'back', d: 600, w: 300 }]);
    return mv('side', keys, { props, gear });
  },
  dip(o) {
    if (o.bench) {
      const props = [{ k: 'bench', x0: 8, x1: 24, y: 34 }];
      if (o.feet) props.push({ k: 'box', x: 41, y: 34, w: 10 });
      const F = o.feet ? [45, 33] : [41.5, FL];
      return mv('side', [{ h: [24.5, 33], t: -5, A: [22.5, 34.5], F, EB: 'back', d: 700, w: 200 }, { h: [26, 40], t: -5, A: [22.5, 34.5], F, EB: 'back', d: 800, w: 150 }], { props });
    }
    if (o.machine) {
      const s = { h: [23, 31.5], t: 0, F: [33, FL] };
      return mv('side', [{ ...s, A: S(2, 7), EB: 'back', d: 700, w: 200 }, { ...s, A: S(0.5, 13.4), EB: 'back', d: 600, w: 300 }], { props: [SEATP], gear: { k: 'handle' } });
    }
    if (o.bwext) {
      const props = [{ k: 'rack', x: 50, y: 28, x0: 38, x1: 50 }];
      return mv('side', [{ h: [20.5, 32.5], t: 52, A: [42, 28], F: [6.5, FL], FT: 40, EB: 'down', d: 800, w: 200 }, { h: [21.5, 35.5], t: 68, A: [42, 28], F: [6.5, FL], FT: 40, EB: 'down', d: 800, w: 150 }], { props });
    }
    const props = o.rings ? [] : [{ k: 'rack', x: 44, y: 27, x0: 35, x1: 46 }];
    const top = { h: [38.5, 25.5], t: 6, A: [40, 27.5], F: [29, 36], EB: 'back', o: o.assist ? { knee: 1 } : {} };
    const bot = { ...top, h: [36.5, 32], t: 22, F: [27, 40] };
    return mv('side', [{ ...top, d: 700, w: 200 }, { ...bot, d: 800, w: 120 }], { props, gear: o.rings ? { k: 'strap', anchor: [[40, 0], [40, 0]] } : null });
  },
  ohp(o) {
    const g = o.g;
    let base = { h: [30, 26], t: 2, F: [30, FL] }, props = [];
    if (o.seat) { base = { h: [23, 31.5], t: -2, F: [33, FL] }; props = [...SEATBACK]; }
    if (o.z) base = { ...FLOORSIT, h: [24, 41] };
    if (o.kneel) base = { h: [28, 32.5], t: 0, f: [[20, 42.5], [36, FL]], kb: ['down', 'fwd'], ft: [180, null] };
    const db = g === 'db' || g === 'db1' || g === 'kb1' || g === 'kb' || g === 'machine';
    const rack = o.behind ? S(-1.8, 0.5) : db ? S(1.5, 1) : S(3.2, 0.6);
    const up = db ? S(0.5, -13.6) : S(-0.3, -13.6);
    const EB = db ? 'down' : 'fwd';
    const one = g === 'db1' || g === 'kb1';
    const k0 = { ...base, A: rack, EB, w: 200 };
    const k1 = { ...base, A: up, EB, d: 750, w: 250 };
    if (one) { k0.a = [rack, HP(1.5, -2.5)]; k1.a = [up, HP(1.5, -2.5)]; k0.eb = [EB, 'back']; k1.eb = [EB, 'back']; }
    const gear = gearFor(g, { db: {}, db1: {}, kb1: {}, machine: { k: 'handle' } });
    if (o.arnold) { k0.A = S(3.5, -2); k0.a = undefined; k0.EB = 'fwd'; }
    if (o.arnold) return mv('side', [{ ...base, A: S(3.5, -1.5), EB: 'fwd', d: 750, w: 200 }, { ...base, A: up, EB: 'down', d: 750, w: 250 }], { props, gear });
    if (o.bradford) return mv('side', [{ ...base, A: S(3.2, 0.6), EB: 'fwd', d: 600, w: 100 }, { ...base, A: S(-0.3, -12.5), EB: 'fwd', d: 500, w: 0 }, { ...base, A: S(-1.8, 0.5), EB: 'down', d: 500, w: 100 }, { ...base, A: S(-0.3, -12.5), EB: 'fwd', d: 500, w: 0 }], { props, gear });
    if (o.cuban) return mv('side', [{ ...base, A: S(1, 13), EB: 'down', d: 600, w: 200 }, { ...base, A: S(2.5, 3), EB: 'up', d: 600, w: 100 }, { ...base, A: S(2.5, -5), EB: 'up', d: 500, w: 100 }, { ...base, A: up, EB: 'down', d: 600, w: 200 }], { props, gear });
    if (o.push) {
      const dip = { ...k0, h: [29, 29], t: 4, d: 350, w: 0 };
      const drive = { ...k1, h: [30, 25.2], F: [30, 41.8], FT: 40, d: 260, e: 'out', w: 80 };
      const keys = [{ ...k0, d: 700, w: 300 }, dip, drive];
      if (o.push === 'jerk') keys.push({ ...k1, h: [28, 30.5], t: 8, d: 220, w: 150 }, { ...k1, d: 600, w: 300 });
      else if (o.push === 'split') keys.push({ ...k1, h: [28.5, 31], t: 4, f: [[37, FL], [20, 42]], ft: [null, 50], kb: ['fwd', 'down'], d: 220, w: 200 }, { ...k1, d: 600, w: 300 });
      else keys.push({ ...k1, d: 300, w: 300 });
      return mv('side', keys, { props, gear });
    }
    if (o.lm) {
      const L = { ...base, f: o.kneel ? base.f : [[35, FL], [24, 42]], ft: o.kneel ? base.ft : [null, 45] };
      if (o.punch) return mv('side', [{ ...L, A: S(4, 3), d: 700, w: 300 }, { ...L, h: [31, 25.5], A: S(11.5, -7), d: 260, e: 'out', w: 300 }], { props, gear: { k: 'lm', anchor: [62, FL] } });
      return mv('side', [{ ...L, A: S(4, 2.5), d: 800, w: 200 }, { ...L, A: S(10, -8.5), d: 700, w: 300 }], { props, gear: g === 'db1' ? { k: 'db', one: true } : g === 'cable' ? { k: 'cable', anchor: [8.5, 38.5] } : { k: 'lm', anchor: [62, FL] } });
    }
    return mv('side', [{ ...k0, d: 700 }, k1], { props, gear, rails: g === 'smith' });
  },
  raise(o) {
    const k = o.kind;
    const g = o.g;
    if (k === 'front') {
      const two = g === 'plate' || g === 'bb' || g === 'ez';
      const gear = g === 'cable' ? { k: 'cable', anchor: [6.5, 41.5] } : gearFor(g, { db: {}, db1: {} });
      return mv('side', [{ ...STAND, ANG: [92, 92], d: 900, w: 200 }, { ...STAND, ANG: [0, 0], d: 700, w: 300 }], { gear, props: g === 'cable' ? [tower(6, 41)] : [], twoHands: two, angles: [{ v: 'sh', p: 'hd0', ref: 'down', deg: 90, say: 'Raise to 90°: arms level with your shoulders. The dashed line is your side (0°).' }] });
    }
    if (k === 'upright') {
      const c = g === 'cable' ? cableTo('cable', 52, 41) : { gear: gearFor(g, { db: {} }), props: [] };
      return mv('side', [{ ...STAND, A: S(1, 13), EB: 'up', d: 800, w: 200 }, { ...STAND, A: S(2.5, 2.5), EB: 'up', d: 650, w: 300 }], c);
    }
    if (k === 'rear') {
      const s = { h: [31, 27], t: 0, tl: 0.5, F: [34, FL], kb: ['out', 'out'] };
      return mv('front', [{ ...s, ANG: [90, 90], d: 800, w: 200 }, { ...s, ANG: [2, 8], d: 650, w: 300 }], { gear: gearFor(g, { db: { vert: true } }) });
    }
    if (k === 'extrot' || k === 'introt') {
      const s = { h: [31, 26], t: 0, F: [34, FL], a: [[28, 21], M(31, [27, 27.5])], eb: ['down', 'down'] };
      const inn = { ...s, a: [[28, 21], M(31, [27, 27.5])], fl: [1, 1] };
      const mid = { ...s, a: [[35.2, 21.5], M(31, [27, 27.5])], fl: [0.12, 1], d: 350, w: 0 };
      const out = { ...s, a: [[42, 21.5], M(31, [27, 27.5])], fl: [1, 1], d: 350, w: 250 };
      const anchor = k === 'extrot' ? [4.5, 21.5] : [58.5, 21.5];
      const gear = g === 'cable' || g === 'band' ? { k: g, one: true, anchor } : g === 'db' || g === 'db1' ? { k: 'db', one: true, vert: true } : null;
      const props = g === 'cable' ? [tower(k === 'extrot' ? 4 : 58, 21)] : g === 'band' ? [{ k: 'post', x: k === 'extrot' ? 3 : 58, y: 18 }] : [];
      const keys = k === 'extrot' ? [{ ...inn, d: 350, w: 200 }, mid, out, { ...mid, d: 350 }] : [{ ...out, d: 350, w: 200 }, mid, { ...inn, d: 350, w: 250 }, { ...mid, d: 350 }];
      return mv('front', keys, { props, gear });
    }
    if (k === 'face') {
      const c = cableTo(g === 'band' ? 'band' : 'cable', 54, 13);
      return mv('side', [{ ...STAND, A: S(13, 0), EB: 'up', d: 800, w: 200 }, { ...STAND, A: S(2, -3), EB: 'up', d: 650, w: 350 }], c);
    }
    if (k === 'apart') {
      const s = { h: [31, 26], t: 0, f: [[34, FL], M(31, [28, FL])] };
      return mv('front', [{ ...s, a: pair(31, [33, 18]), AL: 0.45, d: 700, w: 200 }, { ...s, ANG: [2, 2], d: 600, w: 300 }], { gear: { k: 'loop', between: 'hand' } });
    }
    if (k === 'halo') {
      const s = { h: [31, 26], t: 0, f: [[34, FL], M(31, [28, FL])], eb: ['out', 'out'] };
      const at = (p) => ({ ...s, a: pair(31, p), d: 300, w: 0, e: 'lin' });
      return mv('front', [at([31, 20]), at([37, 9]), at([31, 4.5]), at([25, 9])], { gear: { k: 'kb', two: true } });
    }
    if (k === 'wallslide') {
      const s = { h: [31, 26], t: 0, f: [[34, FL], M(31, [28, FL])] };
      return mv('front', [{ ...s, ANG: [40, -70], d: 900, w: 200 }, { ...s, ANG: [-50, -60], d: 900, w: 200 }], { props: [{ k: 'wall', x: 63, side: 'right' }] });
    }
    if (k === 'ytw') {
      const p = { ...PRONE };
      return mv('side', [{ ...p, ANG: [8, 8], d: 700, w: 200 }, { ...p, t: 86, ANG: [-14, -14], d: 600, w: 400 }]);
    }
    // lateral raises, seen from the front
    const s = { h: [31, 26], t: 0, f: [[34, FL], M(31, [28, FL])] };
    let props = [], gear = gearFor(g, { db: { vert: true }, db1: { vert: true } }), lo = [95, 92], hi = [0, -4];
    if (k === 'y') hi = [-40, -42];
    if (k === 'scap') hi = [-30, -32];
    if (k === 'machine') { lo = [95, 40]; hi = [0, -45]; gear = null; props = [{ k: 'pad', x: 26, y: 18, w: 10, h: 16 }]; }
    if (g === 'band') gear = { k: 'band', to: 'feet' };
    if (g === 'cable') { gear = { k: 'cable', one: true, anchor: [5.5, 41.5] }; props = [tower(5, 41)]; }
    const one = g === 'cable' || g === 'db1' || k === 'lean';
    const t = k === 'lean' ? -10 : 0;
    const seat = k === 'seated' || k === 'machine';
    const body = seat ? { h: [31, 33], t, F: [34, FL], LL: 0.62 } : { ...s, t };
    if (seat) props.push({ k: 'pad', x: 25, y: 34, w: 12, h: 2 });
    const k0 = { ...body, ANG: lo, d: 800, w: 200 };
    const k1 = { ...body, ANG: hi, d: 650, w: 300 };
    if (one) { k0.ang = [lo, null]; k1.ang = [hi, null]; k0.a = k1.a = [[0, 0], M(31, k === 'lean' ? [19, 16] : [24, 28])]; delete k0.ANG; delete k1.ANG; if (gear && gear.k === 'db') gear.one = true; }
    const angles = k === 'y' || k === 'scap' || k === 'machine' || k === 'lean' ? undefined : [{ v: 'sh0', p: 'hd0', ref: 'down', deg: 90, say: 'Raise to 90°: arms level with your shoulders, no higher. The dashed line is your side (0°).' }];
    if (k === 'lu') return mv('front', [{ ...k0, d: 700 }, { ...k1, d: 500, w: 0 }, { ...body, ANG: [-85, -88], d: 500, w: 250 }], { props, gear });
    if (k === 'lean') props.push({ k: 'post', x: 17, y: 12 });
    return mv('front', [k0, k1], { props, gear, angles });
  },
  // ------------------------------------------------------------- pulling
  pullup(o) {
    const props = [{ k: 'bar', x0: 20, x1: 44, y: 2 }];
    const hang = { h: [32, 28.5], t: -3, A: [32.5, 2.5], F: [28.5, 44], EB: 'fwd', w: 250 };
    const top = { h: [32.5, 19], t: 0, A: [32.5, 2.5], F: [29, 34.5], EB: 'fwd', d: 800, w: 200 };
    if (o.assist) { hang.o = { knee: 1 }; top.o = { knee: 1 }; }
    let gear = o.band ? { k: 'band', from: 'knee', anchor: [32.5, 2.5], one: true } : null;
    const nofloor = !o.assist;
    if (o.static) {
      const h2 = o.towel ? { ...hang, A: [32.5, 7], h: [32, 33], LG: [94, 94] } : { ...hang, LG: [94, 94] };
      if (o.towel) gear = { k: 'strap', anchor: [[32.5, 2.5], [32.5, 2.5]] };
      return mv('side', [{ ...h2, d: 900, w: 1400 }, { ...h2, h: [h2.h[0] + 0.6, h2.h[1]], d: 900, w: 200 }], { props, gear, hold: true, nofloor });
    }
    if (o.scap) return mv('side', [{ ...hang, d: 500 }, { ...hang, h: [32, 26.8], sg: -1.5, d: 400, w: 300 }], { props, nofloor });
    if (o.assist) { hang.F = [28, 38]; hang.FT = 180; hang.KB = 'down'; top.F = [28.5, 28.5]; top.FT = 180; top.KB = 'down'; }
    if (o.neg) return mv('side', [{ ...hang, d: 2600, w: 300 }, { ...top, d: 500, w: 400 }], { props, gear, nofloor });
    return mv('side', [{ ...hang, d: 800 }, top], { props, gear, nofloor });
  },
  hangraise(o) {
    const props = [{ k: 'bar', x0: 20, x1: 44, y: 2 }];
    const hang = { h: [32, 28.5], t: -3, A: [32.5, 2.5], EB: 'fwd', LG: [94, 94], w: 250 };
    if (o.chair) {
      const ch = { h: [28, 30], t: -4, ANG: [104, 2], EB: 'down' };
      const chProps = [{ k: 'board', a: [24.5, 16], b: [24.5, 36], w: 2 }, { k: 'pad', x: 26, y: 23, w: 12, h: 2 }];
      return mv('side', [{ ...ch, LG: [92, 92], d: 800, w: 200 }, { ...ch, LG: [-8, 80], d: 700, w: 300 }], { props: chProps });
    }
    const up = o.kind === 'knee' ? { ...hang, t: -8, LG: [-12, 80], d: 700, w: 300 } : o.kind === 'ttb' ? { ...hang, h: [31, 25], t: -28, LG: [-58, -58], d: 700, w: 200 } : { ...hang, t: -10, LG: [0, 0], d: 700, w: 300 };
    return mv('side', [{ ...hang, d: 800 }, up], { props, nofloor: true });
  },
  muscleup() {
    const props = [{ k: 'bar', x0: 22, x1: 44, y: 17 }];
    return mv('side', [
      { h: [31, 41.5], t: -5, A: [33, 17.5], F: [25, 41.5], FT: 60, EB: 'fwd', d: 700, w: 250 },
      { h: [32, 31.5], t: 0, A: [33, 17.5], F: [27, 38], EB: 'fwd', d: 450, e: 'out', w: 0 },
      { h: [32, 26], t: 25, A: [34, 17.5], F: [28, 36], EB: 'back', d: 300, w: 0 },
      { h: [33, 17], t: -3, A: [34, 17.5], F: [30, 32.5], EB: 'back', d: 400, w: 300 },
    ], { props });
  },
  rope() {
    const props = [{ k: 'post', x: 33, y: 0 }];
    return mv('side', [
      { h: [30, 30], t: -4, a: [[33, 6], [33, 15]], f: [[32, 41], [30, 41]], eb: ['fwd', 'fwd'], d: 450, w: 100 },
      { h: [30, 27], t: -4, a: [[33, 6], [33, 3]], f: [[32, 38], [30, 38]], eb: ['fwd', 'fwd'], d: 450, w: 100 },
      { h: [30, 30], t: -4, a: [[33, 15], [33, 6]], f: [[32, 41], [30, 41]], eb: ['fwd', 'fwd'], d: 450, w: 100 },
      { h: [30, 27], t: -4, a: [[33, 3], [33, 6]], f: [[32, 38], [30, 38]], eb: ['fwd', 'fwd'], d: 450, w: 100 },
    ], { props });
  },
  pulldown(o) {
    const g = o.g;
    if (o.straight) {
      const c = cableTo(g === 'band' ? 'band' : 'cable', 54, 5);
      const s = { h: [28, 26.5], t: 25, F: [30, FL] };
      return mv('side', [{ ...s, ANG: [-42, -42], d: 800, w: 200 }, { ...s, ANG: [96, 96], d: 700, w: 300 }], c);
    }
    if (o.pullover) {
      return mv('side', [{ ...LIE, ANG: [172, 172], d: 1000, w: 200 }, { ...LIE, ANG: [-88, -88], d: 900, w: 250 }], { props: [BENCH], gear: { k: 'db', one: true, vert: true } });
    }
    const body = o.kneel ? { ...KNEEL, h: [28, 33.5], t: -10 } : { h: [26, 32.5], t: -15, F: [36, FL] };
    const props = o.kneel ? [] : [{ k: 'bench', x0: 18, x1: 34, y: 35 }, { k: 'pad', x: 31, y: 27, w: 6, h: 2 }];
    const one = o.one;
    const k0 = { ...body, A: [24.5, 7.5], EB: 'down', w: 200 };
    const k1 = { ...body, A: o.kneel ? [29, 19] : [27.5, 18], EB: 'down', d: 800, w: 300 };
    if (one) { k0.a = [[24.5, 7.5], HP(3, -2)]; k1.a = [[28, 18.5], HP(3, -2)]; }
    const gear = g === 'machine' ? { k: 'handle' } : g === 'band' ? { k: 'band', anchor: [24.5, 0], one: true } : [{ k: 'cable', anchor: [24.5, 0], one: true }, { k: 'handle' }];
    const notes = o.kneel ? undefined : ['Lean back slightly, about 15° from sitting straight up.'];
    return mv('side', [{ ...k0, d: 800 }, k1], { props, gear, notes });
  },
  row(o) {
    const g = o.g;
    const k = o.kind || 'bent';
    if (k === 'one') {
      const props = [{ k: 'bench', x0: 18, x1: 45, y: 36 }];
      const s = { h: [28.2, 25.1], t: 80, f: [[27.5, FL], [21, 35]], kb: ['fwd', 'down'], ft: [null, 180], eb: ['up', 'back'] };
      return mv('side', [{ ...s, a: [S(0.5, 13), [40.5, 35.5]], d: 800, w: 200 }, { ...s, a: [HP(3, -2), [40.5, 35.5]], d: 650, w: 300 }], { props, gear: g === 'kb1' ? { k: 'kb', one: true } : { k: 'db', one: true } });
    }
    if (k === 'chest' || k === 'seal' || k === 'iso') {
      const body = k === 'seal' ? { h: [22, 23.5], t: 90, F: [5, 24], FT: 180 } : { h: [24, 30], t: 45, F: [14, FL] };
      const props = k === 'seal' ? [{ k: 'bench', x0: 12, x1: 44, y: 26 }] : [backPad(body, 13, -3.4)];
      return mv('side', [{ ...body, A: S(0.5, 13.3), EB: 'up', d: 800, w: 200 }, { ...body, A: k === 'seal' ? S(-3, 4) : S(-3, 7.5), EB: 'up', d: 650, w: 300 }], { props, gear: g === 'machine' ? { k: 'handle' } : gearFor(g, { db: {} }), angles: k === 'chest' ? [PAD_UP(45, ', chest on the pad')] : undefined });
    }
    if (k === 'cable' || k === 'machine') {
      const c = k === 'cable' ? cableTo('cable', 54, 37) : { gear: { k: 'handle' }, props: [{ k: 'pad', x: 34, y: 18, w: 2, h: 10 }] };
      const props = [{ k: 'bench', x0: 12, x1: 30, y: 38 }, { k: 'board', a: [37, 42], b: [38, 37], w: 2 }, ...c.props];
      const body = k === 'machine' ? { h: [22, 35.5], t: 2, F: [33, 40] } : { h: [20, 35.5], F: [36, 39] };
      const one = o.one;
      const a0 = S(13, 3), a1 = BL(2, 0);
      const k0 = { ...body, t: k === 'machine' ? 4 : 12, A: a0, EB: 'back', d: 800, w: 200 };
      const k1 = { ...body, t: k === 'machine' ? 0 : -6, A: a1, EB: 'back', d: 650, w: 300 };
      if (one) { k0.a = [a0, HP(2, -1)]; k1.a = [a1, HP(2, -1)]; }
      return mv('side', [k0, k1], { props, gear: c.gear ? [{ ...c.gear, one }, { k: 'handle' }] : null });
    }
    if (k === 'inverted') {
      const props = [{ k: 'rack', x: 14, y: 22, x0: 14, x1: 32 }];
      return mv('side', [{ h: [35.3, 38.5], t: -78, A: [23, 22.5], F: [52, 42], FT: -80, EB: 'down', d: 800, w: 200 }, { h: [37.6, 32.9], t: -57.7, A: [23, 22.5], F: [52, 42], FT: -80, EB: 'down', d: 700, w: 300 }], { props });
    }
    if (k === 'trx') {
      return mv('side', [{ h: [26.2, 29.1], t: -35, A: [32, 15], F: [36, FL], FT: -15, EB: 'down', d: 800, w: 200 }, { h: [30.2, 27], t: -20, A: [29.5, 18], F: [36, FL], FT: -15, EB: 'back', d: 700, w: 300 }], { gear: { k: 'strap', anchor: [[46, 0], [46, 0]] } });
    }
    if (k === 'band') {
      const c = cableTo('band', 54, 22);
      return mv('side', [{ ...STAND, A: S(13, 4), EB: 'back', d: 800, w: 200 }, { ...STAND, A: BL(2, -1), EB: 'back', d: 650, w: 300 }], c);
    }
    if (k === 'renegade') {
      const s = { ...PLANK, f: [[14, 42], [17, 42]] };
      return mv('side', [{ ...s, a: [[40, 40.5], [40, 40.5]], d: 600, w: 150 }, { ...s, a: [HP(3, -1), [40, 40.5]], eb: ['up', 'back'], d: 500, w: 150 }, { ...s, a: [[40, 40.5], [40, 40.5]], d: 500, w: 150 }, { ...s, a: [[40, 40.5], HP(3, -1)], eb: ['back', 'up'], d: 500, w: 150 }], { gear: { k: 'db' } });
    }
    // bent over (barbell, dumbbells, T-bar, Meadows, Pendlay, Yates)
    const t = k === 'yates' ? 40 : 60;
    const body = { h: [24, 28], t, F: [30, FL] };
    const k0 = { ...body, A: k === 'pendlay' ? [33.5, 39] : S(0.5, 13.3), EB: 'up', w: 200 };
    if (k === 'pendlay') { k0.h = [24, 27.5]; k0.t = 84; }
    const k1 = { ...body, A: k === 'yates' ? BL(2, 2) : BL(1, 1), EB: 'up', d: 650, w: 300 };
    const one = o.one;
    if (one) { k0.a = [k0.A, [36, 30]]; k1.a = [k1.A, [36, 30]]; delete k0.A; delete k1.A; }
    const gear = g === 'lm' ? { k: 'lm', anchor: [4, FL] } : gearFor(g, { db: {}, db1: {}, kb1: {}, machine: { k: 'handle' } });
    if (k === 'meadows') body.f = [[33, FL], [22, 42]];
    const angles = k === 'bent' ? [{ v: 'hip', p: 'sh', deg: 30, say: 'Torso about 30° up from the floor. The dashed line is the floor (0°).' }] : undefined;
    return mv('side', [{ ...k0, d: k === 'pendlay' ? 500 : 800 }, k1], { gear, rails: g === 'smith', angles });
  },
  shrug(o) {
    const g = o.g;
    const c = g === 'cable' ? cableTo('cable', 52, 41) : { gear: gearFor(g, { db: {}, hex: {}, machine: null }), props: [] };
    if (o.power) return mv('side', [{ h: [28.5, 28], t: 18, A: [32, 31], F: [30, FL], d: 700, w: 300 }, { h: [30, 24], t: -2, A: S(0.6, 13), sg: 3, F: [30, 40.5], FT: 45, d: 220, e: 'out', w: 200 }], { gear: { k: 'bb' } });
    return mv('side', [{ ...STAND, d: 700, w: 200 }, { ...STAND, sg: 2.6, d: 450, w: 500 }], { ...c, rails: g === 'smith' });
  },
  curl(o) {
    const g = o.g;
    const k = o.kind || 'std';
    let body = { ...STAND }, props = [], lo = [95, 94], hi = [100, -60], gear = gearFor(g, { db: { vert: !!o.hammer }, db1: { vert: !!o.hammer }, kb1: {}, machine: { k: 'handle' } });
    if (k === 'conc') { body = { h: [23, 31.5], t: 40, F: [33, FL] }; props = [SEATP]; lo = [92, 90]; hi = [92, -75]; }
    if (k === 'preacher') { body = { h: [23, 31.5], t: 10, F: [33, FL] }; props = [SEATP, { k: 'board', a: [29, 23], b: [37, 30], w: 2, post: [33, 31] }]; lo = [38, 40]; hi = [38, -100]; }
    if (k === 'spider') { body = { h: [24, 30], t: 45, F: [14, FL] }; props = [backPad(body, 13, -3.4)]; lo = [90, 90]; hi = [90, -70]; }
    if (k === 'incline') { body = { h: [25, 32], t: -45, F: [35, FL] }; props = [backPad(body, 14), { k: 'bench', x0: 20, x1: 30, y: 34.5 }]; lo = [92, 92]; hi = [92, -50]; }
    if (k === 'seated') { body = { h: [23, 31.5], t: 0, F: [33, FL] }; props = [SEATP]; }
    if (k === 'bayes') { body = { ...STAND, f: [[34, FL], [25, 42]], ft: [null, 40] }; lo = [118, 118]; hi = [118, -15]; }
    if (g === 'cable' && k !== 'bayes') { props = [...props, tower(54, 41)]; gear = { k: 'cable', anchor: [54.5, 41.5] }; }
    if (k === 'bayes') { props = [tower(5, 36)]; gear = { k: 'cable', one: true, anchor: [5.5, 36.5] }; }
    if (g === 'band') gear = { k: 'band', to: 'feet' };
    if (k === 'high') {
      const s = { h: [31, 26], t: 0, f: [[34, FL], M(31, [28, FL])] };
      return mv('front', [{ ...s, ANG: [-2, -2], d: 800, w: 200 }, { ...s, ANG: [-2, -115], d: 650, w: 300 }], { props: [tower(58, 13), tower(4, 13)], gear: { k: 'cable', anchor: [[58.5, 13.5], [4.5, 13.5]] } });
    }
    if (k === 'drag') return mv('side', [{ ...body, ANG: lo, d: 800, w: 200 }, { ...body, A: CH(1, 0), EB: 'back', d: 700, w: 300 }], { props, gear });
    if (k === 'wrist') {
      const s = { h: [23, 31.5], t: 25, F: [33, FL], A: KN(0, 3, -2), EB: 'down' };
      return mv('side', [{ ...s, go: [0, 2.5], d: 600, w: 150 }, { ...s, go: [0, -2.5], d: 500, w: 250 }], { props: [SEATP], gear });
    }
    if (k === 'btb') {
      const s = { ...STAND, A: HP(-4, 3), EB: 'down' };
      return mv('side', [{ ...s, go: [0, 2], d: 600, w: 150 }, { ...s, go: [0, -2], d: 500, w: 250 }], { gear });
    }
    if (k === '21s') {
      const mid = [98, 10];
      return mv('side', [{ ...body, ANG: lo, d: 600, w: 100 }, { ...body, ANG: mid, d: 450, w: 100 }, { ...body, ANG: lo, d: 450, w: 100 }, { ...body, ANG: mid, d: 450, w: 100 }, { ...body, ANG: hi, d: 450, w: 100 }, { ...body, ANG: mid, d: 450, w: 100 }, { ...body, ANG: hi, d: 450, w: 100 }], { props, gear });
    }
    const k0 = { ...body, ANG: lo, d: 800, w: 200 };
    const k1 = { ...body, ANG: hi, d: 650, w: 300 };
    if (o.alt) return mv('side', [k0, { ...k1, ang: [hi, lo] }, { ...k0 }, { ...k1, ang: [lo, hi] }], { props, gear });
    if (o.one || g === 'db1' || g === 'kb1' || k === 'conc') { k0.ang = [lo, k === 'conc' ? [80, 60] : [95, 94]]; k1.ang = [hi, k === 'conc' ? [80, 60] : [95, 94]]; delete k0.ANG; delete k1.ANG; if (gear) gear = { ...gear, one: true }; }
    const angles = k === 'incline' ? [PAD_UP(45)] : k === 'spider' ? [PAD_UP(45, ', chest on the pad')] : undefined;
    return mv('side', [k0, k1], { props, gear, angles });
  },
  grip(o) {
    if (o.kind === 'gripper') return mv('side', [{ ...STAND, ang: [[80, 20], [95, 94]], go: [1.5, 0], d: 400, w: 150 }, { ...STAND, ang: [[80, 20], [95, 94]], go: [-0.6, 0], d: 300, w: 300 }], { gear: { k: 'gripper' } });
    if (o.kind === 'roller') return mv('side', [{ ...STAND, ANG: [-2, -2], o: { hang: 40 }, d: 100, w: 0 }, { ...STAND, ANG: [-2, -2], o: { hang: 26 }, d: 3000, w: 400 }], { gear: { k: 'handle' } });
    if (o.kind === 'pinch') return mv('side', [{ ...STAND, d: 900, w: 1400 }, { ...STAND, h: [30, 26.3], d: 900, w: 200 }], { gear: { k: 'plate', r: 3.5 }, hold: true });
    if (o.kind === 'bucket') {
      const s = { h: [27, 26.5], t: 45, F: [30, FL], EB: 'down' };
      return mv('side', [{ ...s, A: [36, 38.5], d: 300, w: 100 }, { ...s, A: [38, 38], d: 300, w: 100 }], { front: [{ k: 'bucket', x: 33, y: 36 }] });
    }
    if (o.kind === 'towel') {
      const s = { ...SEAT, A: KN(0, 1, -1) };
      return mv('side', [{ ...s, FT: 0, d: 500, w: 200 }, { ...s, FT: -14, d: 400, w: 300 }], { props: [SEATP, { k: 'pad', x: 32, y: 43, w: 8, h: 1 }] });
    }
    return mv('side', [{ ...STAND, d: 900, w: 1400 }, { ...STAND, h: [30, 26.3], d: 900, w: 200 }], { hold: true });
  },
  tricep(o) {
    const g = o.g;
    const k = o.kind || 'pushdown';
    if (k === 'pushdown') {
      const c = g === 'band' ? { gear: { k: 'band', anchor: [52.5, 4.5] }, props: [{ k: 'post', x: 52, y: 3 }] } : cableTo('cable', 52, 4);
      const s = { ...STAND, t: 8 };
      const k0 = { ...s, ANG: [92, -25], d: 800, w: 200 }, k1 = { ...s, ANG: [92, 92], d: 600, w: 300 };
      if (o.one) { k0.ang = [[92, -25], [95, 94]]; k1.ang = [[92, 92], [95, 94]]; delete k0.ANG; delete k1.ANG; c.gear = { ...c.gear, one: true }; }
      return mv('side', [k0, k1], c);
    }
    if (k === 'oh') {
      const cable = g === 'cable';
      const s = cable ? { ...STAND, t: 20, f: [[35, FL], [25, 42]], ft: [null, 40] } : o.seat ? { h: [23, 31.5], t: 0, F: [33, FL] } : STAND;
      const lo = cable ? [-60, 125] : [-100, 100], hi = cable ? [-60, -60] : [-100, -95];
      const gear = cable ? { k: 'cable', anchor: [4.5, 30.5] } : gearFor(g, { db1: { vert: true }, db: { vert: true, one: true } });
      const props = cable ? [tower(4, 30)] : o.seat ? [SEATP] : [];
      const one = o.one;
      const k0 = { ...s, ANG: lo, d: 900, w: 150 }, k1 = { ...s, ANG: hi, d: 700, w: 300 };
      if (one) { k0.ang = [lo, [95, 94]]; k1.ang = [hi, [95, 94]]; delete k0.ANG; delete k1.ANG; }
      return mv('side', [k0, k1], { gear, props });
    }
    if (k === 'skull') {
      let body = LIE, props = [BENCH];
      if (o.incline) { body = { h: [29, 32.5], t: -45, F: [37, FL], KB: 'up' }; props = [backPad(body, 14), { k: 'bench', x0: 24, x1: 33, y: 35 }]; }
      if (o.decline) { body = { h: [28, 30.5], t: -110, F: [37, 35], KB: 'up' }; props = [backPad(body, 16, 3.2, false), { k: 'post', x: 22, y: 34 }, { k: 'pad', x: 36, y: 37, w: 3, h: 2 }]; }
      const ua = o.incline ? -60 : o.decline ? -110 : -100;
      const gear = g === 'cable' ? { k: 'cable', anchor: [3.5, 40.5] } : gearFor(g, { db: {} });
      if (g === 'cable') props = [...props, tower(3, 40)];
      if (o.tate) return mv('side', [{ ...body, A: S(1, -13.3), EB: 'up', d: 800, w: 200 }, { ...body, A: CH(1, -2.5), EB: 'up', d: 650, w: 200 }], { props, gear });
      const angles = o.incline ? [PAD_UP(45)] : o.decline ? [PAD_DOWN(20, ', head end low')] : undefined;
      return mv('side', [{ ...body, ANG: [ua - 5, ua], d: 900, w: 200 }, { ...body, ANG: [ua - 5, ua + 265], d: 700, w: 150 }], { props, gear, angles });
    }
    if (k === 'kickback') {
      if (g === 'cable') {
        const s = { h: [26, 27], t: 60, F: [30, FL], a: [null, [36, 30]] };
        return mv('side', [{ ...s, ang: [[172, 95], null], d: 700, w: 200 }, { ...s, ang: [[172, 175], null], d: 550, w: 300 }], { props: [tower(54, 41)], gear: { k: 'cable', one: true, anchor: [54.5, 41.5] } });
      }
      const props = [{ k: 'bench', x0: 18, x1: 45, y: 36 }];
      const s = { h: [28.2, 25.1], t: 80, f: [[27.5, FL], [21, 35]], kb: ['fwd', 'down'], ft: [null, 180], a: [null, [40.5, 35.5]], eb: ['up', 'back'] };
      return mv('side', [{ ...s, ang: [[175, 95], null], d: 700, w: 200 }, { ...s, ang: [[175, 178], null], d: 550, w: 300 }], { props, gear: { k: 'db', one: true } });
    }
    if (k === 'machine') {
      const s = { h: [23, 31.5], t: 0, F: [33, FL] };
      return mv('side', [{ ...s, ANG: [45, -50], d: 800, w: 200 }, { ...s, ANG: [45, 45], d: 600, w: 300 }], { props: [SEATP, { k: 'board', a: [27, 21], b: [33, 27], w: 2 }], gear: { k: 'handle' } });
    }
    return MOVES.tricep({ ...o, kind: 'pushdown' });
  },
  // ------------------------------------------------------------- core
  crunch(o) {
    const k = o.kind || 'crunch';
    const hands = HD(0.5, -1.5);
    if (k === 'cable' || k === 'machine') {
      const c = k === 'cable' ? cableTo('cable', 54, 4) : { gear: null, props: [{ k: 'pad', x: 22, y: 34, w: 14, h: 2 }] };
      const body = k === 'cable' ? { ...KNEEL, h: [30, 33.5], A: HD(1.5, -0.5), EB: 'down' } : { h: [27, 31.5], F: [36, FL], A: HD(1.5, 0), EB: 'down' };
      return mv('side', [{ ...body, t: k === 'cable' ? 15 : 0, d: 800, w: 200 }, { ...body, t: k === 'cable' ? 70 : 40, c: -2.5, d: 600, w: 300 }], c);
    }
    if (k === 'ball') {
      const s = { h: [29, 35], F: [37, FL], A: hands, EB: 'up' };
      return mv('side', [{ ...s, t: -100, d: 800, w: 200 }, { ...s, t: -55, c: -1.5, d: 600, w: 300 }], { props: [{ k: 'ball', x: 25, y: 37, r: 6 }] });
    }
    if (k === 'decline') {
      const s = { h: [30, 30.5], F: [38, 35], KB: 'up', A: hands, EB: 'up' };
      return mv('side', [{ ...s, t: -110, d: 800, w: 200 }, { ...s, t: o.situp ? -15 : -55, c: -1.8, d: 700, w: 250 }], { props: [{ k: 'board', a: [35, 32.5], b: [13, 40.5], w: 2, post: [22, 37.5] }, { k: 'pad', x: 37, y: 37, w: 3, h: 2 }], angles: [PAD_DOWN(20, ', head end low')] });
    }
    if (k === 'heel') {
      const s = { ...SUP, t: -72, c: -1, F: [35, 42.5] };
      return mv('side', [{ ...s, a: [AK(0, -2, -2), [24, 37]], d: 350, w: 120 }, { ...s, a: [[24, 37], AK(1, -2, -2)], d: 350, w: 120 }]);
    }
    if (k === 'bicycle') {
      const s = { ...SUP, t: -66, c: -1, A: hands, EB: 'up' };
      return mv('side', [{ ...s, lg: [[-100, -12], [-15, -15]], d: 450, w: 100 }, { ...s, lg: [[-15, -15], [-100, -12]], d: 450, w: 100 }]);
    }
    if (k === 'reverse') return mv('side', [{ ...SUP, A: [20, 42.6], LG: [-90, 0], d: 700, w: 200 }, { ...SUP, h: [28, 39.5], t: -98, A: [20, 42.6], LG: [-140, -50], d: 600, w: 250 }]);
    if (k === 'toes') return mv('side', [{ ...SUP, LG: [-88, -88], ANG: [-90, -90], d: 700, w: 200 }, { ...SUP, t: -62, c: -1.5, LG: [-88, -88], ANG: [-62, -62], d: 600, w: 250 }]);
    if (k === 'vup') return mv('side', [{ ...SUPL, ANG: [178, 178], d: 700, w: 250 }, { ...SUPL, h: [28, 41.5], t: -42, c: -1.5, LG: [-48, -48], ANG: [-46, -46], d: 550, w: 200 }]);
    if (k === 'situp') return mv('side', [{ ...SUP, A: CH(0, -1), EB: 'up', d: 800, w: 200 }, { ...SUP, t: -8, c: -1.5, A: CH(0, -1), EB: 'up', d: 700, w: 250 }]);
    if (k === 'hollow') {
      const h = { ...SUPL, t: -78, c: -1, LG: [-10, -10], ANG: [190, 190] };
      if (o.rock) return mv('side', [{ ...h, t: -72, LG: [-4, -4], d: 400, w: 50 }, { ...h, t: -84, LG: [-18, -18], d: 400, w: 50 }]);
      return mv('side', [{ ...h, d: 900, w: 1400 }, { ...h, t: -79, d: 900, w: 200 }], { hold: true });
    }
    if (k === 'deadbug') {
      const s = { ...SUP, LG: [-90, 0], ANG: [-90, -90] };
      return mv('side', [{ ...s, d: 500, w: 150 }, { ...s, ang: [[185, 185], [-90, -90]], lg: [[-90, 0], [-5, -5]], d: 700, w: 200 }, { ...s, d: 500, w: 150 }, { ...s, ang: [[-90, -90], [185, 185]], lg: [[-5, -5], [-90, 0]], d: 700, w: 200 }], { gear: o.g === 'db' || o.g === 'db1' || o.g === 'kb1' || o.g === 'plate' ? null : null });
    }
    if (k === 'flutter' || k === 'scissor') {
      const s = { ...SUPL, a: [[22, 42.6], [22, 42.6]] };
      const big = k === 'scissor' ? 24 : 12;
      return mv('side', [{ ...s, lg: [[-big, -big], [-3, -3]], d: 200, w: 30 }, { ...s, lg: [[-3, -3], [-big, -big]], d: 200, w: 30 }]);
    }
    if (k === 'legraise') return mv('side', [{ ...SUPL, a: [[22, 42.6], [22, 42.6]], LG: [-3, -3], d: 900, w: 150 }, { ...SUPL, a: [[22, 42.6], [22, 42.6]], LG: [-88, -88], d: 700, w: 250 }]);
    if (k === 'wipers') return mv('side', [{ ...SUPL, a: [[16, 42.6], [16, 42.6]], LG: [-88, -88], d: 700, w: 150 }, { ...SUPL, a: [[16, 42.6], [16, 42.6]], LG: [-62, -62], LL: 0.8, d: 700, w: 150 }, { ...SUPL, a: [[16, 42.6], [16, 42.6]], LG: [-88, -88], d: 700, w: 150 }, { ...SUPL, a: [[16, 42.6], [16, 42.6]], LG: [-112, -112], LL: 0.8, d: 700, w: 150 }]);
    if (k === 'oblique') return mv('side', [{ ...SUP, A: hands, EB: 'up', d: 700, w: 200 }, { ...SUP, t: -65, c: -1.5, a: [hands, KN(0, -1, -1)], eb: ['up', 'down'], d: 600, w: 250 }]);
    return mv('side', [{ ...SUP, A: hands, EB: 'up', d: 700, w: 200 }, { ...SUP, t: -64, c: -1.8, A: hands, EB: 'up', d: 600, w: 300 }]);
  },
  plank(o) {
    const k = o.kind || 'plank';
    if (k === 'side' || k === 'copen') {
      const cx = 32;
      const s = { h: [cx, 36], t: -70, a: [{ at: 'sh', dx: 0, dy: 0 }, M(cx, [19, 42.5])], al: [1, 0.55], ang: [[-75, -75], null], f: [[49, 40.6], M(cx, [48.5, 42.8])], kb: ['out', 'out'] };
      if (k === 'copen') { s.f = [[49, 35.5], M(cx, [44, 42.5])]; s.kb = ['out', 'down']; }
      return mv('front', [{ ...s, d: 900, w: 1400 }, { ...s, h: [cx, 35.4], d: 900, w: 200 }], { props: k === 'copen' ? [{ k: 'bench', x0: 44, x1: 60, y: 37 }] : [], hold: true });
    }
    if (k === 'crawl') {
      const b = { h: [24, 31.5], t: 72, KB: 'down', EB: 'back' };
      return mv('side', [{ ...b, a: [[38, 43], [34, 43]], f: [[16, 42.5], [20.5, 41]], ft: [80, 60], d: 300, w: 40 }, { ...b, a: [[34, 43], [38, 43]], f: [[20.5, 41], [16, 42.5]], ft: [60, 80], d: 300, w: 40 }], { scroll: 10 });
    }
    if (k === 'crab') {
      const b = { h: [29, 33], t: -125, KB: 'up', EB: 'back' };
      return mv('side', [{ ...b, a: [[19, 43], [22, 43]], f: [[37, FL], [34, 41.5]], d: 300, w: 40 }, { ...b, a: [[22, 43], [19, 43]], f: [[34, 41.5], [37, FL]], d: 300, w: 40 }], { scroll: 10 });
    }
    if (k === 'updown') return mv('side', [{ ...ELBOWS, d: 450, w: 200 }, { ...PLANK, d: 450, w: 200 }]);
    if (k === 'taps') return mv('side', [{ ...PLANK, d: 350, w: 120 }, { ...PLANK, a: [CH(-1, 0), [40, 43]], eb: ['down', 'back'], d: 350, w: 120 }, { ...PLANK, d: 350, w: 120 }, { ...PLANK, a: [[40, 43], CH(-1, 0)], eb: ['back', 'down'], d: 350, w: 120 }]);
    if (k === 'climbers') return mv('side', [{ ...PLANK, f: [[34, 38], [14, 42]], kb: ['fwd', 'fwd'], ft: [60, 75], d: 170, w: 30, e: 'lin' }, { ...PLANK, f: [[14, 42], [34, 38]], kb: ['fwd', 'fwd'], ft: [75, 60], d: 170, w: 30, e: 'lin' }]);
    if (k === 'bear') {
      const b = { ...QUAD, h: [24, 31.5], F: [16, 41.5] };
      if (o.touch) return mv('side', [{ ...b, d: 500, w: 150 }, { ...b, a: [KN(0, 1, -1), [35.6, 43]], lg: [[60, 150], null], f: [null, [16, 41.5]], eb: ['down', 'back'], d: 450, w: 200 }]);
      return mv('side', [{ ...b, d: 900, w: 1400 }, { ...b, h: [24, 31], d: 900, w: 200 }], { hold: true });
    }
    if (k === 'stirpot') {
      const s = { ...ELBOWS, h: [28, 35.5], t: 72, A: [44, 36], F: [12, 42] };
      return mv('side', [{ ...s, d: 300, w: 0, e: 'lin' }, { ...s, t: 75, h: [28.5, 35], d: 300, w: 0, e: 'lin' }, { ...s, t: 73, h: [29, 35.8], d: 300, w: 0, e: 'lin' }, { ...s, t: 70, h: [28.4, 36.2], d: 300, w: 0, e: 'lin' }], { props: [{ k: 'ball', x: 45, y: 38.5, r: 4.5 }] });
    }
    if (k === 'wheel') {
      const kn = { F: [16.5, 42.5], KB: 'down', FT: 180, EB: 'down' };
      return mv('side', [{ ...kn, h: [25.5, 33.8], t: 35, A: [34, 37.5], d: 900, w: 200 }, { ...kn, h: [32, 38.2], t: 66, A: [52.5, 38], d: 1100, w: 200 }], { gear: { k: 'wheel' } });
    }
    if (k === 'balltuck') {
      const s = { ...PLANK, F: [16, 34.5], FT: 90 };
      return mv('side', [{ ...s, o: { ball: [15, 38.5, 5] }, d: 700, w: 200 }, { ...s, h: [30, 30], t: 70, F: [27, 33], kb: ['fwd', 'fwd'], o: { ball: [27, 38.5, 5] }, d: 600, w: 300 }]);
    }
    if (k === 'dragon') {
      const s = { A: [8.5, 35], EB: 'down' };
      return mv('side', [{ ...s, h: [18.1, 22.2], t: -160, LG: [-70, -70], d: 1300, w: 300 }, { ...s, h: [25.7, 31], t: -102, LG: [-12, -12], d: 1500, w: 200 }], { props: [{ k: 'bench', x0: 6, x1: 40, y: 36 }] });
    }
    if (k === 'lsit') {
      const s = { h: [26, 33.5], t: 0, A: [27, 37], EB: 'back', LG: [-2, -2] };
      return mv('side', [{ ...s, d: 900, w: 1400 }, { ...s, h: [26, 33], d: 900, w: 200 }], { props: [{ k: 'box', x: 24, y: 38, w: 6 }], hold: true });
    }
    if (k === 'superman') {
      const lo = { ...PRONE, ANG: [2, 2] }, hi = { ...PRONE, t: 80, c: 1, ANG: [-12, -12], lg: [[188, 188], [188, 188]], f: [null, null] };
      return mv('side', [{ ...lo, d: 700, w: 250 }, { ...hi, d: 600, w: o.hold ? 1500 : 400 }], { hold: !!o.hold });
    }
    if (k === 'birddog') {
      const q = { ...QUAD };
      return mv('side', [{ ...q, d: 500, w: 150 }, { ...q, ang: [[-2, -2], null], a: [null, [35.6, 43]], lg: [null, [182, 182]], f: [[16, 42.5], null], d: 700, w: 300 }, { ...q, d: 500, w: 150 }, { ...q, ang: [null, [-2, -2]], a: [[35.6, 43], null], lg: [[182, 182], null], f: [null, [16, 42.5]], d: 700, w: 300 }]);
    }
    if (k === 'weighted') return mv('side', [{ ...ELBOWS, d: 900, w: 1400 }, { ...ELBOWS, h: [28.6, 37.8], d: 900, w: 200 }], { gear: { k: 'plate', at: 'back', r: 3.5 }, hold: true });
    return mv('side', [{ ...ELBOWS, d: 900, w: 1400 }, { ...ELBOWS, h: [28.6, 37.8], d: 900, w: 200 }], { hold: true });
  },
  twist(o) {
    const k = o.kind || 'russian';
    const cx = 31;
    if (k === 'russian') {
      const s = { h: [cx, 38.5], tl: 0.82, F: [35, 42], LL: 0.65, kb: ['out', 'out'], EB: 'down' };
      return mv('front', [{ ...s, t: 8, a: pair(cx, [39, 32]), d: 500, w: 150 }, { ...s, t: -8, a: pair(cx, [23, 32]), d: 500, w: 150 }], { gear: o.g === 'none' ? null : { k: 'mb', r: 2.6 } });
    }
    if (k === 'lm') {
      const s = { h: [cx, 27], t: 0, f: [[36, FL], M(cx, [26, FL])] };
      return mv('front', [{ ...s, t: 6, a: pair(cx, [40, 32]), d: 600, w: 150 }, { ...s, a: pair(cx, [31, 9]), d: 500, w: 0 }, { ...s, t: -6, a: pair(cx, [22, 32]), d: 500, w: 150 }, { ...s, a: pair(cx, [31, 9]), d: 500, w: 0 }], { gear: { k: 'lm', anchor: [31, 40] } });
    }
    if (k === 'chop' || k === 'lift') {
      const s = { h: [cx, 27], t: 0, f: [[37, FL], M(cx, [25, FL])] };
      const hiP = [46, 10], loP = [21, 36];
      const anchor = k === 'chop' ? [58.5, 6.5] : [4.5, 41.5];
      const k0 = { ...s, t: k === 'chop' ? 6 : -8, a: pair(cx, k === 'chop' ? hiP : loP), d: 800, w: 200 };
      const k1 = { ...s, t: k === 'chop' ? -8 : 6, h: [cx, 29], a: pair(cx, k === 'chop' ? loP : hiP), d: 600, w: 300 };
      return mv('front', [k0, k1], { props: [k === 'chop' ? tower(58, 6) : tower(4, 41)], gear: { k: o.g === 'band' ? 'band' : 'cable', one: true, anchor } });
    }
    if (k === 'pallof') {
      const k0 = { ...STAND, A: S(4, 5), EB: 'down', d: 700, w: 200 };
      const k1 = { ...STAND, A: S(13.4, 4.5), EB: 'down', d: 600, w: o.hold ? 1500 : 500 };
      return mv('side', o.hold ? [{ ...k1, d: 900 }, { ...k1, h: [30, 26.3], d: 900, w: 200 }] : [k0, k1], { props: [tower(26, 21)], gear: { k: o.g === 'band' ? 'band' : 'cable', anchor: [26.5, 21.5] }, hold: !!o.hold });
    }
    if (k === 'sidebend') {
      const s = { h: [cx, 26], f: [[34, FL], M(cx, [28, FL])] };
      const gear = o.g === 'cable' ? { k: 'cable', one: true, anchor: [58.5, 41.5] } : { k: 'db', one: true, vert: true };
      return mv('front', [{ ...s, t: 0, a: [[36, 27.5], M(cx, [24, 12])], d: 600, w: 150 }, { ...s, t: 14, a: [[40, 31], M(cx, [27, 12])], d: 700, w: 200 }, { ...s, t: 0, a: [[36, 27.5], M(cx, [24, 12])], d: 600, w: 150 }, { ...s, t: -10, a: [[33, 26], M(cx, [28, 13])], d: 600, w: 200 }], { props: o.g === 'cable' ? [tower(58, 41)] : [], gear });
    }
    if (k === 'windmill') {
      const s = { h: [cx, 26], f: [[39, FL], M(cx, [23, FL])], ang: [[-85, -85], null] };
      return mv('front', [{ ...s, t: 0, a: [null, M(cx, [26, 28])], d: 900, w: 200 }, { ...s, h: [33, 28], t: -38, a: [null, M(33, [24, 40])], ang: [[-60, -60], null], d: 1000, w: 300 }], { gear: { k: 'kb', one: true, dir: 'arm' } });
    }
    if (k === 'sideslam') {
      const s = { h: [cx, 27], f: [[37, FL], M(cx, [25, FL])] };
      return mv('front', [{ ...s, t: 4, a: pair(cx, [34, 4]), d: 600, w: 150 }, { ...s, t: -12, h: [cx, 31], a: pair(cx, [22, 38]), d: 260, e: 'in', w: 300 }], { gear: { k: 'mb', r: 3 } });
    }
    return MOVES.twist({ ...o, kind: 'russian' });
  },
  getup() {
    const up = [-90, -90];
    return mv('side', [
      { ...SUP, ang: [up, null], a: [null, [16, 42.6]], f: [[36.5, 42.5], null], lg: [null, [0, 0]], d: 800, w: 300 },
      { ...SUP, t: -55, ang: [up, null], a: [null, [20, 42.6]], f: [[36.5, 42.5], null], lg: [null, [0, 0]], d: 700, w: 200 },
      { ...SUP, t: -25, ang: [up, null], a: [null, [17, 42.6]], f: [[36.5, 42.5], null], lg: [null, [0, 0]], d: 700, w: 200 },
      { h: [27, 34], t: -40, ang: [up, null], a: [null, [17, 42.6]], f: [[36.5, 42.5], [43, 42.5]], kb: ['up', 'up'], ft: [null, -90], d: 600, w: 200 },
      { h: [27, 33.5], t: -8, ang: [up, null], a: [null, HP(0, 2)], f: [[35, FL], [19, 42.5]], kb: ['fwd', 'down'], ft: [null, 180], d: 800, w: 200 },
      { h: [30, 26], t: 0, ang: [up, null], a: [null, S(0.6, 13.4)], F: [30, FL], d: 800, w: 400 },
    ], { gear: { k: 'kb', one: true, dir: 'arm' } });
  },
  march(o) {
    const s = { ...STAND, A: S(0.6, 13.4) };
    return mv('side', [{ ...s, d: 400, w: 150 }, { ...s, lg: [[-5, 88], null], f: [null, [30, FL]], d: 350, w: 300 }, { ...s, d: 400, w: 150 }, { ...s, lg: [null, [-5, 88]], f: [[30, FL], null], d: 350, w: 300 }], { gear: o.band ? { k: 'loop', between: 'ankle' } : gearFor(o.g, { db: {} }) });
  },
  // ------------------------------------------------------------- neck
  neck(o) {
    const k = o.kind || 'flex';
    if (k === 'flex') {
      const s = { h: [30, 33.5], t: -90, F: [37, FL], KB: 'up', a: [HP(2, -1), { at: 'head', dx: 0, dy: -1.5 }], EB: 'down' };
      return mv('side', [{ ...s, nk: -45, d: 900, w: 200 }, { ...s, nk: 40, d: 700, w: 300 }], { props: [{ k: 'bench', x0: 16, x1: 46, y: 36 }], gear: o.g === 'plate' ? { k: 'plate', at: 'face', r: 3 } : null });
    }
    if (k === 'ext') {
      const s = { h: [28, 27], t: 35, F: [30, FL], A: KN(0, 1.5, -1), EB: 'down' };
      return mv('side', [{ ...s, nk: 45, go: [0, 1], d: 900, w: 200 }, { ...s, nk: -30, d: 700, w: 300 }], { gear: { k: 'chain' } });
    }
    if (k === 'side') {
      const s = { h: [36, 33.5], t: -90, a: [HP(-3, -3), M(36, [24, 37])], f: [[52, 33], M(36, [52, 34])] };
      return mv('front', [{ ...s, nk: 35, d: 800, w: 200 }, { ...s, nk: -30, d: 700, w: 300 }], { props: [{ k: 'bench', x0: 20, x1: 56, y: 37 }] });
    }
    if (k === 'tuck') return mv('side', [{ ...STAND, nk: -4, d: 600, w: 300 }, { ...STAND, nk: 12, h: [29.6, 26], d: 500, w: 1200 }], { hold: true });
    if (k === 'stretch') {
      const s = { h: [31, 33], t: 0, F: [34, FL], LL: 0.62 };
      return mv('front', [{ ...s, nk: 0, a: [HD(-1, -2.5), M(31, [26, 33])], d: 900, w: 300 }, { ...s, nk: 26, a: [HD(-1, -2.5), M(31, [26, 33])], d: 900, w: 1200 }], { props: [{ k: 'pad', x: 25, y: 34, w: 12, h: 2 }], hold: true });
    }
    const band = o.g === 'band' || k === 'band';
    return mv('side', [{ ...STAND, nk: 0, A: band ? S(0.6, 13.4) : HD(2, -1), d: 600, w: 150 }, { ...STAND, nk: 30, A: band ? S(0.6, 13.4) : HD(2, -1), d: 600, w: 200 }, { ...STAND, nk: 0, A: band ? S(0.6, 13.4) : HD(2, -1), d: 600, w: 150 }, { ...STAND, nk: -28, A: band ? S(0.6, 13.4) : HD(-2.5, -1), d: 600, w: 200 }], band ? { props: [{ k: 'post', x: 6, y: 6 }], gear: { k: 'band', from: 'head', one: true, anchor: [7, 9] } } : {});
  },
  // ------------------------------------------------------------- carries, walking and running
  carry(o) {
    const g = o.g;
    const k = o.kind || 'farmer';
    const keys = WALK({ t: o.t || 2 }).map((w, i) => ({ ...w }));
    let gear = null;
    for (const w of keys) {
      if (k === 'farmer') w.A = S(0.8, 13.4);
      if (k === 'suitcase') w.a = [S(0.8, 13.4), HP(1.5, -2.5)], w.eb = ['down', 'back'];
      if (k === 'overhead') { w.ang = [[-88, -88], null]; w.a = [null, HP(1.5, -2.5)]; w.eb = ['down', 'back']; }
      if (k === 'hug') w.A = CH(2, 1);
      if (k === 'walk' || k === 'ruck') w.ang = i2(w);
    }
    function i2(w) { const back = w.f[0][0] < 28; return back ? [[75, 70], [110, 100]] : [[110, 100], [75, 70]]; }
    if (k === 'farmer') gear = g === 'hex' ? { k: 'hex' } : g === 'kb' || g === 'kb1' ? { k: 'kb' } : { k: 'db' };
    if (k === 'suitcase') gear = { k: g === 'kb1' ? 'kb' : 'db', one: true };
    if (k === 'overhead') gear = { k: g === 'kb1' ? 'kb' : 'db', one: true, dir: 'arm' };
    if (k === 'hug') gear = { k: 'bag', at: 'chest' };
    if (k === 'ruck') gear = { k: 'pack' };
    return mv('side', keys, { gear, scroll: 12 });
  },
  run(o) {
    const keys = RUN({ t: o.t, knee: o.knee });
    const props = o.tread ? [{ k: 'tread', x0: 10, x1: 46, y: 22 }] : [];
    if (o.resist) return mv('side', RUN({ t: 22 }), { scroll: 26, gear: { k: 'band', from: 'hip', anchor: [1, 31] }, props: [{ k: 'post', x: 0, y: 28 }] });
    return mv('side', keys, { scroll: o.tread ? 0 : (o.speed || 30), props, front: o.tread ? [] : [] });
  },
  inplace(o) {
    const k = o.kind || 'highknees';
    if (k === 'highknees') return mv('side', [{ h: [30, 26], t: 0, f: [[38, 34], [30, FL]], kb: ['fwd', 'fwd'], ang: [[60, -30], [120, 30]], d: 160, w: 20 }, { h: [30, 26], t: 0, f: [[30, FL], [38, 34]], kb: ['fwd', 'fwd'], ang: [[120, 30], [60, -30]], d: 160, w: 20 }]);
    if (k === 'buttkicks') return mv('side', [{ h: [30, 26], t: 4, f: [[25, 30], [30, FL]], kb: ['down', 'down'], ang: [[60, -30], [120, 30]], d: 160, w: 20 }, { h: [30, 26], t: 4, f: [[30, FL], [25, 30]], kb: ['down', 'down'], ang: [[120, 30], [60, -30]], d: 160, w: 20 }], { scroll: 6 });
    if (k === 'askip') return mv('side', [{ h: [30, 25], t: 2, f: [[37, 33], [30, 41.5]], ft: [0, 40], kb: ['fwd', 'fwd'], ang: [[120, 30], [60, -30]], d: 220, w: 40 }, { h: [30, 25], t: 2, f: [[30, 41.5], [37, 33]], ft: [40, 0], kb: ['fwd', 'fwd'], ang: [[60, -30], [120, 30]], d: 220, w: 40 }], { scroll: 16 });
    if (k === 'kneehug') return mv('side', [{ ...STAND, d: 400, w: 100 }, { h: [30, 26], t: 0, lg: [[-70, 70], null], f: [null, [30, 41.5]], ft: [null, 40], A: KN(0, 1, 1), EB: 'down', d: 400, w: 300 }, { ...STAND, d: 400, w: 100 }, { h: [30, 26], t: 0, lg: [null, [-70, 70]], f: [[30, 41.5], null], ft: [40, null], A: KN(1, 1, 1), EB: 'down', d: 400, w: 300 }], { scroll: 6 });
    if (k === 'frank') return mv('side', [{ ...STAND, d: 400, w: 100 }, { h: [30, 26], t: 0, lg: [[-8, -8], null], f: [null, [30, FL]], ang: [[95, 94], [-4, -4]], d: 400, w: 200 }, { ...STAND, d: 400, w: 100 }, { h: [30, 26], t: 0, lg: [null, [-8, -8]], f: [[30, FL], null], ang: [[-4, -4], [95, 94]], d: 400, w: 200 }], { scroll: 6 });
    if (k === 'legswing') return mv('side', [{ h: [30, 26], t: 2, lg: [[-20, -20], null], f: [null, [30, FL]], a: [[40, 18], [40, 18]], d: 500, w: 50 }, { h: [30, 26], t: 2, lg: [[150, 150], null], f: [null, [30, FL]], a: [[40, 18], [40, 18]], d: 500, w: 50 }], { props: [{ k: 'post', x: 41, y: 14 }] });
    if (k === 'hipcircle') return mv('side', [{ ...STAND, A: HP(1.5, -2.5), EB: 'back', lg: [[-5, 85], null], f: [null, [30, FL]], d: 400, w: 0 }, { ...STAND, A: HP(1.5, -2.5), EB: 'back', lg: [[-5, 85], null], ll: [0.55, 1], f: [null, [30, FL]], d: 400, w: 0 }, { ...STAND, A: HP(1.5, -2.5), EB: 'back', lg: [[130, 100], null], f: [null, [30, FL]], d: 400, w: 0 }, { ...STAND, A: HP(1.5, -2.5), EB: 'back', lg: [[95, 95], null], f: [null, [30, FL]], d: 400, w: 150 }]);
    if (k === 'balance') {
      const s = { ...STAND, f: [[30, FL], [24, 36]], kb: ['fwd', 'down'], a: [S(9, 4), S(9, 4)] };
      const lift = o.bosu ? 3 : 0;
      const k0 = shift({ ...s, t: 0, d: 700, w: 300 }, 0, -lift), k1 = shift({ ...s, t: 4, d: 700, w: 300 }, 0, -lift);
      k0.f = [[30, FL - lift], [24, 36 - lift]]; k1.f = k0.f;
      if (o.throw) {
        return mv('side', [{ ...k0, a: [CH(2, 0), CH(2, 0)], o: { ball: [36, 19] }, d: 500, w: 150 }, { ...k0, A: S(13, 1), o: { ball: [52, 18] }, d: 300, w: 100 }, { ...k0, a: [CH(2, 0), CH(2, 0)], o: { ball: [36, 19] }, d: 400, w: 200 }], { props: [...(o.bosu ? [{ k: 'bosu', x: 31 }] : []), { k: 'board', a: [56, 30], b: [60, 14], w: 2, post: [58, 30] }] });
      }
      return mv('side', [k0, k1], { props: o.bosu ? [{ k: 'bosu', x: 31 }] : [], hold: true });
    }
    if (k === 'star') return mv('side', [{ h: [29, 29], t: 10, f: [[30, FL], [32, 40]], A: HP(1.5, -2.5), EB: 'back', d: 500, w: 100 }, { h: [27, 32], t: 18, f: [[30, FL], [44, 42.5]], A: HP(1.5, -2.5), EB: 'back', d: 600, w: 300 }, { h: [29, 29], t: 10, f: [[30, FL], [32, 40]], A: HP(1.5, -2.5), EB: 'back', d: 500, w: 100 }, { h: [31, 32], t: 30, f: [[30, FL], [15, 42.5]], A: HP(1.5, -2.5), EB: 'back', d: 600, w: 300 }]);
    if (k === 'tke') return mv('side', [{ h: [29.5, 27], t: 4, f: [[33, FL], [26, 42]], ft: [null, 40], A: HP(1.5, -2.5), EB: 'back', d: 600, w: 200 }, { h: [30, 26], t: 2, f: [[33, FL], [26, 42]], ft: [null, 40], A: HP(1.5, -2.5), EB: 'back', d: 500, w: 400 }], { gear: { k: 'band', from: 'knee', one: true, anchor: [53, 34] }, props: [{ k: 'post', x: 53, y: 30 }] });
    if (k === 'bladesq') return mv('side', [{ ...STAND, ANG: [95, 0], d: 600, w: 200 }, { ...STAND, ANG: [118, 18], d: 500, w: 800 }], { hiAdd: ['traps'] });
    if (k === 'armcircle') {
      const s = { h: [31, 26], t: 0, f: [[34, FL], M(31, [28, FL])] };
      const at = (x, y) => ({ ...s, a: [[x, y], [x, y]], d: 220, w: 0, e: 'lin' });
      return mv('front', [at(47, 13), at(49, 15), at(47, 17), at(45, 15)]);
    }
    if (k === 'jacks') {
      const s = { h: [31, 26], t: 0 };
      return mv('front', [{ ...s, ANG: [92, 92], f: [[33, FL], M(31, [29, FL])], d: 280, w: 40 }, { ...s, h: [31, 25], ANG: [-55, -60], f: [[40, FL], M(31, [22, FL])], d: 280, w: 40 }]);
    }
    return MOVES.inplace({ kind: 'highknees' });
  },
  shuffle(o) {
    const s = { h: [31, 31], t: 0, a: pair(31, [36, 25]) };
    if (o.carioca) return mv('front', [{ h: [31, 27], t: 4, a: pair(31, [40, 22]), f: [[37, FL], M(31, [25, FL])], d: 220, w: 0 }, { h: [31, 27], t: -4, a: pair(31, [40, 22]), f: [[37, FL], M(31, [38, 41.5])], d: 220, w: 0 }, { h: [31, 27], t: 4, a: pair(31, [40, 22]), f: [[37, FL], M(31, [25, FL])], d: 220, w: 0 }, { h: [31, 27], t: -2, a: pair(31, [40, 22]), f: [[37, FL], M(31, [34, FL])], d: 220, w: 0 }], { scroll: 22 });
    return mv('front', [{ ...s, f: [[36, FL], M(31, [26, FL])], d: 160, w: 30 }, { ...s, h: [31, 30.5], f: [[40, 41.5], M(31, [29, FL])], d: 160, w: 30 }], { scroll: o.ladder ? 18 : 24 });
  },
  sled(o) {
    const k = o.kind || 'push';
    if (k === 'pull') return mv('side', WALK({ t: 18 }).map((w) => ({ ...w, A: S(3, 10) })), { scroll: 8, props: [{ k: 'sled', x: 0, y: 34 }], gear: { k: 'strap', from: 'hip', one: true, anchor: [10, 40] } });
    const keys = RUN({ t: k === 'drive' ? 62 : 55, knee: 0 }).map((r) => ({ ...r, h: [26, 30], A: S(11, 4), ang: [null, null], EB: 'down', d: 260 }));
    return mv('side', keys, { scroll: 8, front: [{ k: 'sled', x: 44, y: k === 'drive' ? 20 : 24, pad: k === 'drive' }] });
  },
  getoff(o) {
    const stance = { h: [28, 32], t: 78, a: [[41, 43], KN(1, 2, -1)], f: [[31, FL], [24, 42.5]], ft: [null, 55], eb: ['back', 'down'], d: 300, w: 700 };
    const step1 = { h: [33, 30], t: 55, ang: [[70, 10], [150, 60]], f: [[39, FL], [24, 41.5]], ft: [null, 60], d: 220, e: 'out', w: 0 };
    const step2 = { h: [38, 28], t: 45, ang: [[140, 60], [55, -20]], f: [[33, 41.5], [45, FL]], ft: [60, null], d: 220, w: 300 };
    const props = o.chute ? [{ k: 'chute', x0: 26, x1: 58, y: 22 }] : [];
    if (o.snap) { stance.o = { ball: [52, 42, 2] }; step1.o = { ball: [46, 34, 2] }; step2.o = { ball: [42, 30, 2] }; }
    return mv('side', [stance, step1, step2], { props });
  },
  dline(o) {
    const k = o.kind || 'punch';
    const stance = { h: [27, 30], t: 40, f: [[33, FL], [22, 42]], ft: [null, 50], A: S(6, 5), EB: 'down' };
    if (k === 'punch') return mv('side', [{ ...stance, d: 500, w: 300 }, { ...stance, h: [31, 29], t: 35, ANG: [-6, -6], f: [[37, FL], [24, 41.5]], d: 220, e: 'out', w: 300 }], { front: o.bag ? [{ k: 'bag', x: 48, y: 14, h: 29 }] : [] });
    if (k === 'swim') return mv('side', [{ ...stance, d: 400, w: 200 }, { ...stance, ang: [[-80, -100], null], a: [null, S(6, 5)], d: 300, w: 50 }, { ...stance, h: [31, 29], ang: [[150, 110], null], a: [null, S(8, 4)], f: [[38, FL], [26, 42]], d: 300, w: 200 }]);
    if (k === 'rip') return mv('side', [{ ...stance, d: 400, w: 200 }, { ...stance, h: [31, 29], ang: [[40, -70], null], a: [null, S(6, 5)], f: [[38, FL], [26, 42]], d: 260, e: 'out', w: 200 }]);
    if (k === 'shed') return mv('side', [{ ...stance, d: 500, w: 200 }, { ...stance, h: [31, 29], ANG: [-6, -6], f: [[37, FL], [24, 41.5]], d: 220, e: 'out', w: 150 }, { ...stance, h: [34, 28], ang: [[40, -70], [100, 60]], f: [[33, 41.5], [43, FL]], d: 260, w: 200 }], { front: [{ k: 'bag', x: 48, y: 14, h: 29 }] });
    if (k === 'wrestle') return mv('side', [{ ...stance, d: 600, w: 300 }, { h: [33, 33.5], t: 45, A: S(9, 6), f: [[41, FL], [26, 42.5]], kb: ['fwd', 'down'], ft: [null, 180], d: 300, e: 'out', w: 300 }]);
    return MOVES.dline({ kind: 'punch' });
  },
  bike(o) {
    const cx = 32, cy = 37, r = 4.2;
    const props = [{ k: 'bike', sx: 24, sy: 29, bx: 42, by: 22, cx, cy, fan: !!o.air }];
    const keys = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const p = (q) => [cx + r * Math.cos(q), cy + r * Math.sin(q)];
      const k = { h: [24.5, 27], t: 35, F: null, f: [p(a), p(a + Math.PI)], kb: ['fwd', 'fwd'], ft: [10, 10], A: [41.5, 22], EB: 'down', d: 110, w: 0, e: 'lin' };
      if (o.air) k.a = [[41 + 3 * Math.cos(a), 23], [41 - 3 * Math.cos(a), 23]];
      keys.push(k);
    }
    return mv('side', keys, { props });
  },
  armbike() {
    const cx = 34, cy = 23, r = 3;
    const keys = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const p = (q) => [cx + r * Math.cos(q), cy + r * Math.sin(q)];
      keys.push({ ...SEAT, t: 6, a: [p(a), p(a + Math.PI)], EB: 'down', d: 110, w: 0, e: 'lin' });
    }
    return mv('side', keys, { props: [SEATP, { k: 'board', a: [36, 23], b: [40, 43], w: 2 }] });
  },
  ellip() {
    const keys = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = (q) => [30 + 5 * Math.cos(q), 39.5 + 1.6 * Math.sin(q)];
      const hx = (q) => 43 + 3 * Math.cos(q);
      keys.push({ h: [29, 23.5], t: 4, f: [p(a), p(a + Math.PI)], a: [[hx(a + Math.PI), 18], [hx(a), 18]], ft: [0, 0], d: 160, w: 0, e: 'lin' });
    }
    return mv('side', keys, { props: [{ k: 'tread', x0: 18, x1: 44, y: 16 }] });
  },
  rower() {
    const props = [{ k: 'rower', x0: 8, x1: 50 }];
    const catchK = { h: [27, 37.5], t: 25, F: [38, 39], KB: 'up', A: S(12.5, 2), EB: 'down', d: 1000, w: 100 };
    const finish = { h: [21.5, 37.5], t: -14, F: [38, 39], KB: 'up', A: BL(1, 1), EB: 'back', d: 600, e: 'out', w: 150 };
    return mv('side', [catchK, finish], { props, gear: { k: 'cable', anchor: [48.5, 36.5] } });
  },
  skierg() {
    const c = { gear: { k: 'cable', anchor: [50.5, 5.5] }, props: [tower(50, 5)] };
    return mv('side', [{ h: [30, 26], t: 4, A: S(7, -11), EB: 'down', F: [30, FL], d: 800, w: 100 }, { h: [26.5, 30.5], t: 48, A: S(2, 12.5), EB: 'down', F: [30, FL], d: 450, e: 'out', w: 150 }], c);
  },
  stairs(o) {
    const props = o.machine ? [{ k: 'stairs', x: 30 }] : [{ k: 'stairs', x: 30 }];
    return mv('side', [{ h: [33, 25], t: 10, f: [[36, 36.5], [29, 39.5]], ang: [[70, 20], [110, 60]], d: 380, w: 0 }, { h: [33, 25], t: 10, f: [[29, 39.5], [36, 36.5]], ang: [[110, 60], [70, 20]], d: 380, w: 0 }], { props });
  },
  swim() {
    const b = { h: [22, 30], t: 92 };
    const L = (a, b2) => [[176 + a, 176 + a], [176 + b2, 176 + b2]];
    return mv('side', [
      { ...b, ang: [[0, 0], [180, 180]], lg: L(-5, 5), d: 300, w: 0, e: 'lin' },
      { ...b, ang: [[90, 90], [270, 270]], lg: L(5, -5), d: 300, w: 0, e: 'lin' },
      { ...b, ang: [[180, 180], [0, 0]], lg: L(-5, 5), d: 300, w: 0, e: 'lin' },
      { ...b, ang: [[270, 270], [90, 90]], lg: L(5, -5), d: 300, w: 0, e: 'lin' },
    ], { props: [{ k: 'water' }], scroll: 0 });
  },
  jumprope() {
    return mv('side', [
      { h: [30, 26], t: 0, A: S(4, 12), F: [30, FL], o: { rope: 0.5 }, d: 200, w: 0, e: 'lin' },
      { h: [30, 23.5], t: 0, A: S(4, 12), F: [30, 40.5], FT: 50, o: { rope: 0 }, d: 200, w: 0, e: 'lin' },
    ]);
  },
  burpee() {
    return mv('side', [
      { ...STAND, d: 500, w: 100 },
      { h: [26, 35], t: 50, A: [37, 43], F: [30, FL], EB: 'back', d: 350, w: 0 },
      { ...PLANK, d: 280, w: 0 },
      { ...PUSHB, d: 350, w: 0 },
      { ...PLANK, d: 350, w: 0 },
      { h: [26, 35], t: 50, A: [37, 43], F: [30, FL], EB: 'back', d: 280, w: 0 },
      { h: [30, 21.5], t: 0, A: [31.5, 0.5], EB: 'fwd', F: [30, 38.5], FT: 55, d: 280, e: 'out', w: 100 },
    ]);
  },
  ropes() {
    const s = { h: [28, 31], t: 22, f: [[34, FL], [23, 42.5]], ft: [null, 40], EB: 'down' };
    return mv('side', [{ ...s, a: [S(8, 3), S(8, 9)], o: { waves: 0 }, d: 220, w: 0, e: 'lin' }, { ...s, a: [S(8, 9), S(8, 3)], o: { waves: 0.5 }, d: 220, w: 0, e: 'lin' }]);
  },
  sport(o) {
    const k = o.kind;
    if (k === 'box') {
      const s = { h: [28, 27], t: 8, f: [[34, FL], [23, 42]], ft: [null, 45], a: [HD(3.5, 3), HD(4, 4)], eb: ['down', 'down'] };
      return mv('side', [{ ...s, d: 300, w: 200 }, { ...s, h: [29, 27], a: [S(13.4, 0), HD(4, 4)], d: 140, e: 'out', w: 120 }, { ...s, d: 220, w: 200 }, { ...s, t: 14, h: [30, 27], a: [HD(3.5, 3), S(13.4, 0)], d: 160, e: 'out', w: 120 }], { front: [{ k: 'bag', x: 50, y: 8, h: 26 }] });
    }
    if (k === 'shoot') return mv('side', [{ h: [27.5, 30], t: 15, A: CH(2, 0), EB: 'down', F: [30, FL], o: { ball: [35, 19] }, d: 500, w: 200 }, { h: [30, 22.5], t: 0, A: S(2, -11), EB: 'fwd', F: [30, 39.5], FT: 55, o: { ball: [33, 6] }, d: 300, e: 'out', w: 0 }, { h: [30, 22.5], t: 0, A: S(5, -11.5), EB: 'fwd', F: [30, 39.5], FT: 55, o: { ball: [62, -6] }, d: 400, w: 0 }, { h: [28, 29], t: 10, A: S(6, 6), F: [30, FL], d: 300, w: 300 }]);
    if (k === 'kick') return mv('side', [{ h: [28, 26], t: 4, f: [[30, FL], [30, FL]], ang: [[110, 100], [70, 60]], o: { ball: [38, 41.3] }, d: 600, w: 200 }, { h: [28, 26], t: 0, lg: [[130, 160], null], f: [null, [30, FL]], ang: [[60, 30], [120, 100]], o: { ball: [38, 41.3] }, d: 350, w: 50 }, { h: [30, 26], t: -6, lg: [[-30, -25], null], f: [null, [30, FL]], ang: [[130, 100], [40, 20]], o: { ball: [66, 26] }, d: 220, e: 'out', w: 300 }]);
    if (k === 'tennis') return mv('side', [{ h: [30, 27], t: 6, f: [[35, FL], [24, 42]], ft: [null, 40], ang: [[150, 165], [60, 20]], d: 600, w: 250 }, { h: [31, 27], t: 10, f: [[35, FL], [24, 42]], ft: [null, 40], ang: [[-15, -45], [100, 80]], d: 260, e: 'out', w: 300 }], { gear: { k: 'racket' } });
    if (k === 'spike') return mv('side', [{ h: [27, 30], t: 25, ANG: [130, 130], F: [30, FL], d: 600, w: 150 }, { h: [30, 23.5], t: 0, ang: [[-120, -60], [-80, -80]], F: [30, 40.5], FT: 55, o: { ball: [37, 4] }, d: 280, e: 'out', w: 80 }, { h: [30, 23.5], t: 10, ang: [[20, 30], [-60, -60]], F: [30, 40.5], FT: 55, o: { ball: [60, 30] }, d: 200, e: 'out', w: 100 }, { h: [28, 30], t: 15, A: S(6, 8), F: [30, FL], d: 300, w: 300 }]);
    return MOVES.run({});
  },
  thruster(o) {
    const g = o.g === 'none' ? 'db' : o.g;
    const H = g === 'bb' ? S(3.2, 0.6) : S(1.5, 1);
    return mv('side', [{ h: [24, 36], t: 38, A: H, EB: g === 'bb' ? 'fwd' : 'down', F: [30, FL], d: 700, w: 100 }, { h: [30, 26], t: 2, A: S(0.3, -13.6), EB: 'down', F: [30, FL], d: 450, e: 'out', w: 300 }], { gear: gearFor(g, { db: {} }) });
  },
  // ------------------------------------------------------------- jumps and throws
  jump(o) {
    const k = o.kind || 'vertical';
    const dip = { h: [27.5, 31], t: 25, ANG: [130, 130], F: [30, FL], d: 450, w: 60 };
    const stand = { ...STAND, d: 400, w: 300 };
    if (k === 'pogo') return mv('side', [{ ...STAND, A: S(1, 12), d: 150, w: 0 }, { ...STAND, h: [30, 22.5], A: S(1, 12), F: [30, 39.5], FT: 55, d: 150, w: 0 }]);
    if (k === 'single') return mv('side', [{ h: [30, 26.5], t: 4, f: [[30, FL], [25, 35]], kb: ['fwd', 'down'], A: S(4, 11), d: 180, w: 0 }, { h: [31, 22.5], t: 4, f: [[31, 39.5], [26, 31]], ft: [55, null], kb: ['fwd', 'down'], A: S(4, 11), d: 180, w: 0 }], { scroll: o.scroll ? 10 : 0 });
    const air = { h: [30, 22.5], t: 0, ANG: [-50, -50], F: [30, 39.5], FT: 55, d: 260, e: 'out', w: 100 };
    if (k === 'tuck') air.F = [34, 28], air.ANG = [70, 10];
    const land = { ...dip, ANG: [60, 30], d: 260, w: 150 };
    if (k === 'box') {
      const props = [{ k: 'box', x: 40, y: 36, w: 14 }];
      return mv('side', [{ ...stand, h: [24, 26], F: [24, FL], d: 500 }, { ...dip, h: [21.5, 31], F: [24, FL] }, { ...air, h: [36, 19], F: [39, 30], FT: 20, ANG: [-20, -20] }, { h: [41, 28], t: 38, F: [46, 35], ANG: [60, 30], d: 220, w: 150 }, { h: [46, 18], t: 2, A: S(0.6, 13.4), F: [46, 35], d: 500, w: 300 }], { props });
    }
    if (k === 'depth') {
      const props = [{ k: 'box', x: 4, y: 36, w: 14 }];
      return mv('side', [{ h: [11, 18], t: 2, A: S(0.6, 13.4), F: [11, 35], d: 500, w: 300 }, { h: [22, 21], t: 4, A: S(6, 10), f: [[26, 35], [14, 35]], d: 300, w: 0 }, { h: [26.5, 33], t: 30, ANG: [130, 130], F: [31, FL], d: 250, w: 40 }, { ...air, h: [31, 21.5], F: [31, 38.5], ANG: [-40, -40], d: 230 }, { h: [28.5, 31], t: 25, ANG: [60, 30], F: [31, FL], d: 260, w: 300 }], { props });
    }
    if (k === 'seated') {
      const props = [{ k: 'box', x: 12, y: 34, w: 14 }];
      return mv('side', [{ h: [21, 31.5], t: 8, A: S(5, 8), F: [30, FL], d: 500, w: 400 }, { ...air, h: [30, 21.5], F: [30, 38.5], ANG: [-40, -40] }, { h: [28, 31], t: 25, ANG: [60, 30], F: [31, FL], d: 260, w: 400 }], { props });
    }
    if (k === 'broad') return mv('side', [{ ...stand, h: [16, 26], F: [16, FL] }, { ...dip, h: [13.5, 31], F: [16, FL] }, { ...air, h: [28, 19], F: [33, 30], FT: 20, ANG: [-20, -20] }, { h: [38, 33], t: 35, F: [44, FL], ANG: [40, 10], d: 260, w: 300 }, { h: [44, 26], t: 2, A: S(0.6, 13.4), F: [44, FL], d: 400, w: 400 }]);
    if (k === 'hurdle') {
      const props = [{ k: 'hurdle', x: 33, y: 33 }];
      return mv('side', [{ ...stand, h: [20, 26], F: [20, FL] }, { ...dip, h: [17.5, 31], F: [20, FL] }, { ...air, h: [32, 18.5], F: [36, 30], FT: 20, ANG: [-20, -20] }, { h: [43, 31], t: 25, F: [47, FL], ANG: [60, 30], d: 260, w: 300 }], { props });
    }
    if (k === 'lateral') {
      const R = { h: [40, 29], t: 6, a: pair(40, [44, 26]), f: [[42, FL], M(40, [44, 37])], d: 300, w: 200 };
      const mid = { h: [31, 22], t: 0, a: pair(31, [36, 22]), f: [[34, 36], M(31, [29, 36])], d: 260, w: 0 };
      const L = { h: [22, 29], t: -6, a: pair(22, [18, 26]), f: [[24, 37], M(22, [20, FL])], d: 300, w: 200 };
      L.f = [[2 * 22 - 20 + 0, 37], [2 * 22 - 20, FL]];
      return mv('front', [R, mid, { h: [22, 29], t: -6, a: pair(22, [26, 26]), f: [[20, 37], [24, FL]], d: 300, w: 200 }, mid]);
    }
    return mv('side', [stand, dip, air, land]);
  },
  throw(o) {
    const k = o.kind || 'pass';
    if (k === 'pass') {
      const s = { h: [28, 27], t: 8, f: [[34, FL], [23, 42]], ft: [null, 45], EB: 'down' };
      return mv('side', [{ ...s, A: S(3.5, 4), o: { ball: [37, 20] }, d: 400, w: 250 }, { ...s, h: [30, 27], A: S(13.4, 3), o: { ball: [45, 19] }, d: 200, e: 'out', w: 0 }, { ...s, h: [30, 27], A: S(13.4, 3), o: { ball: [55, 19] }, d: 200, w: 0 }, { ...s, A: S(8, 4), o: { ball: [43, 20] }, d: 300, w: 100 }], { props: [{ k: 'wall', x: 58, side: 'right' }] });
    }
    if (k === 'toss') return mv('side', [{ ...STAND, A: S(3, 11), o: { ball: [34, 24.5] }, d: 400, w: 200 }, { h: [25, 35], t: 40, A: S(1, 13), F: [30, FL], o: { ball: [33, 41] }, d: 500, w: 150 }, { h: [30, 23.5], t: -14, ANG: [-115, -115], F: [30, 39.5], FT: 50, o: { ball: [22, 6] }, d: 300, e: 'out', w: 0 }, { h: [30, 25], t: -5, ANG: [-110, -110], F: [30, 42], o: { ball: [4, -8] }, d: 400, w: 300 }]);
    if (k === 'scoop') return mv('side', [{ h: [25, 34], t: 40, A: S(2, 12), F: [30, FL], o: { ball: [34, 40] }, d: 500, w: 250 }, { h: [30, 24], t: -4, ANG: [-50, -50], F: [30, 41], FT: 40, o: { ball: [44, 13] }, d: 300, e: 'out', w: 0 }, { h: [30, 25], t: -4, ANG: [-50, -50], F: [30, 42], o: { ball: [68, -6] }, d: 400, w: 300 }]);
    if (k === 'rot') {
      const cx = 31;
      const s = { h: [cx, 29], f: [[37, FL], M(cx, [25, FL])] };
      return mv('front', [{ ...s, t: 6, a: pair(cx, [40, 30]), o: { ball: [40, 30] }, d: 500, w: 250 }, { ...s, t: -8, a: pair(cx, [18, 24]), o: { ball: [16, 23] }, d: 260, e: 'out', w: 0 }, { ...s, t: -8, a: pair(cx, [18, 24]), o: { ball: [-6, 18] }, d: 300, w: 300 }]);
    }
    if (k === 'slam') return mv('side', [{ h: [30, 25.5], t: -6, ANG: [-80, -80], F: [30, 42], FT: 45, d: 600, w: 150 }, { h: [25, 34], t: 45, A: [40, 38.5], EB: 'down', F: [30, FL], d: 260, e: 'in', w: 300 }], { gear: { k: 'mb', r: 3 } });
    if (k === 'wallball') return mv('side', [{ h: [24, 36], t: 38, A: S(4, 4), F: [30, FL], o: { ball: [38, 26] }, d: 500, w: 150 }, { h: [30, 25], t: 0, A: S(5, -12.5), EB: 'down', F: [30, 41], FT: 40, o: { ball: [36, 12] }, d: 300, e: 'out', w: 0 }, { h: [30, 26], t: 2, A: S(5, -12.5), EB: 'down', F: [30, FL], o: { ball: [44, 0] }, d: 350, w: 50 }, { h: [30, 26], t: 2, A: S(4, 4), F: [30, FL], o: { ball: [34, 18] }, d: 400, w: 50 }], { props: [{ k: 'wall', x: 52, side: 'right' }] });
    return MOVES.throw({ kind: 'pass' });
  },
  // ------------------------------------------------------------- Olympic lifts
  oly(o) {
    const k = o.kind || 'clean';
    const g = o.g || 'bb';
    const floor = { h: [25, 33.5], t: 52, A: [32.5, 39], F: [30, FL], d: 900, w: 300 };
    const knee = { h: [26.5, 30.5], t: 40, A: [33, 33], F: [30, FL], d: 450, w: 0 };
    const hang = { h: [27, 28.5], t: 30, A: [32.5, 31.5], F: [30, FL], d: 500, w: 150 };
    const ext = { h: [30.5, 24.5], t: -8, A: [32, 24], sg: 2.5, F: [30, 41], FT: 45, d: 250, e: 'out', w: 0 };
    const standRack = { h: [30, 26], t: 3, A: S(3.2, 0.6), EB: 'fwd', F: [30, FL], d: 600, w: 300 };
    const catchFull = { h: [24.5, 36.5], t: 25, A: S(3.2, 0.6), EB: 'fwd', F: [30, FL], d: 220, w: 150 };
    const catchPow = { ...catchFull, h: [27.5, 30.5], t: 12 };
    const ohUp = S(-1, -13.6);
    const snFull = { h: [25, 36], t: 22, A: ohUp, EB: 'down', F: [30, FL], d: 260, w: 150 };
    const snPow = { ...snFull, h: [27.5, 30.5], t: 10 };
    const standOH = { h: [30, 26], t: 2, A: ohUp, EB: 'down', F: [30, FL], d: 600, w: 300 };
    const gear = gearFor(g, { db: {}, db1: {}, kb1: { dir: 'arm' } });
    const start = o.hang ? [{ ...STAND, A: [31.8, 27.5], d: 700, w: 200 }, hang] : [floor, knee];
    if (k === 'pull') return mv('side', [floor, knee, { ...ext, d: 260 }, { ...floor, d: 700, w: 200 }], { gear });
    if (k === 'highpull') return mv('side', [o.hang ? { ...STAND, A: [31.8, 27.5], d: 700 } : floor, o.hang ? hang : knee, { ...ext, A: S(3, 3), EB: 'up' }, { ...STAND, A: [31.8, 27.5], d: 500, w: 200 }], { gear });
    if (k === 'clean') return mv('side', [...start, ext, o.power ? catchPow : catchFull, standRack], { gear });
    if (k === 'snatch') {
      const st = o.hang ? [{ ...STAND, A: [32.5, 29], d: 700, w: 200 }, { ...hang, A: [33, 30] }] : [{ ...floor, A: [33, 39] }, { ...knee, A: [33.5, 33] }];
      return mv('side', [...st, { ...ext, A: [32.5, 26.5] }, o.power ? snPow : snFull, standOH], { gear });
    }
    if (k === 'cj') return mv('side', [floor, knee, ext, catchFull, standRack, { ...standRack, h: [29, 29], t: 4, d: 350, w: 0 }, { h: [28.5, 31], t: 4, A: S(-0.3, -13.6), EB: 'fwd', f: [[37, FL], [20, 42]], ft: [null, 50], kb: ['fwd', 'down'], d: 240, w: 200 }, { ...standOH, A: S(-0.3, -13.6), EB: 'fwd' }], { gear });
    if (k === 'dbsnatch') {
      const one = { ...floor, a: [[31.5, 38.5], HP(1, 3)], eb: ['down', 'down'] };
      return mv('side', [{ ...one, h: [24, 33.5], t: 50 }, { ...ext, a: [[32, 25], HP(1, 2)] }, { h: [27.5, 30.5], t: 10, a: [S(0, -13.6), HP(1.5, -2.5)], eb: ['down', 'back'], F: [30, FL], d: 260, w: 150 }, { h: [30, 26], t: 2, a: [S(0, -13.6), HP(1.5, -2.5)], eb: ['down', 'back'], F: [30, FL], d: 600, w: 300 }], { gear: g === 'kb1' ? { k: 'kb', one: true, dir: 'arm' } : { k: 'db', one: true } });
    }
    if (k === 'kbsnatch' || k === 'kbclean') {
      const bot = { h: [24.5, 29.5], t: 62, a: [[27, 36], HP(1.5, -2.5)], eb: ['down', 'back'], F: [30, FL], d: 450, w: 60 };
      const top = k === 'kbsnatch' ? { h: [30, 26], t: -2, a: [S(0, -13.6), HP(1.5, -2.5)], eb: ['down', 'back'], F: [30, FL], d: 450, e: 'out', w: 300 } : { h: [30, 26], t: 2, a: [S(2.5, 2), HP(1.5, -2.5)], eb: ['down', 'back'], F: [30, FL], d: 400, e: 'out', w: 300 };
      return mv('side', [bot, top], { gear: { k: 'kb', one: true, dir: 'arm' } });
    }
    if (k === 'dbclean') return mv('side', [{ ...STAND, A: S(0.8, 13.4), d: 700, w: 200 }, { h: [27, 28.5], t: 30, A: S(0.5, 13.3), F: [30, FL], d: 500, w: 100 }, { ...ext, A: S(1, 9) }, { ...catchPow, A: S(1.5, 1), EB: 'down' }, { ...standRack, A: S(1.5, 1), EB: 'down' }], { gear: { k: 'db' } });
    if (k === 'sandbag') return mv('side', [{ h: [24, 36], t: 40, A: [34, 38], F: [30, FL], o: { bag: [34, 40.5] }, d: 700, w: 250 }, { h: [24.5, 34], t: 25, A: [31, 31], F: [30, FL], o: { bag: [31, 31] }, d: 450, w: 100 }, { h: [30, 25], t: -4, A: S(1.5, -1), EB: 'down', F: [30, 41], FT: 40, o: { bag: [31, 12] }, d: 300, e: 'out', w: 0 }, { h: [30, 26], t: 2, A: S(1.5, -1), EB: 'down', F: [30, FL], o: { bag: [31, 12] }, d: 400, w: 400 }]);
    if (k === 'tire') return mv('side', [{ h: [26, 35], t: 50, A: [40, 42], F: [30, FL], o: { tire: [58, 0] }, d: 300, w: 400 }, { h: [32, 30], t: 45, A: [45, 33.8], F: [33, FL], o: { tire: [58, 35] }, d: 600, w: 0 }, { h: [38, 27], t: 25, A: [52, 26], F: [40, FL], o: { tire: [58, 72] }, d: 500, w: 0 }, { h: [40, 26], t: 15, ANG: [-10, -10], F: [42, FL], o: { tire: [58, 175] }, d: 400, w: 400 }]);
    return MOVES.oly({ ...o, kind: 'clean' });
  },
  // ------------------------------------------------------------- stretches and mobility (mostly holds)
  stretch(o) {
    const k = o.kind;
    const hold = (a, b, { view = 'side', ...more } = {}) => mv(view, [{ ...a, d: 900, w: 1300 }, { ...b, d: 900, w: 300 }], { hold: true, ...more });
    const cx = 31;
    const st = { h: [cx, 26], t: 0, f: [[34, FL], M(cx, [28, FL])] };
    switch (k) {
      case 'chest': return mv('front', [{ ...st, a: [[26, 18.5], M(cx, [34, 21])], d: 900, w: 1300 }, { ...st, a: [[24.5, 18.5], M(cx, [35, 21])], d: 900, w: 300 }], { hold: true });
      case 'tri': return mv('front', [{ ...st, ang: [[-100, 115], null], a: [null, M(cx, [33, 6])], d: 900, w: 1300 }, { ...st, ang: [[-105, 120], null], a: [null, M(cx, [32, 5])], d: 900, w: 300 }], { hold: true });
      case 'doorway': return hold({ ...STAND, t: 8, ang: [[178, -88], [95, 94]], f: [[35, FL], [25, 42]], ft: [null, 40] }, { ...STAND, t: 12, h: [31, 26], ang: [[182, -88], [95, 94]], f: [[35, FL], [25, 42]], ft: [null, 40] }, { props: [{ k: 'post', x: 15, y: 4 }] });
      case 'lat': return hold({ h: [24, 26], t: 90, A: [45, 29.5], F: [28, FL], EB: 'down' }, { h: [23, 26.5], t: 92, A: [45, 29.5], F: [28, FL], EB: 'down' }, { props: [{ k: 'box', x: 44, y: 30, w: 12 }] });
      case 'child': return hold({ h: [20, 37.5], t: 95, ANG: [5, 2], LG: [26, 176], FT: 180 }, { h: [19.5, 37.8], t: 97, ANG: [5, 2], LG: [26, 176], FT: 180 });
      case 'cobra': return hold({ ...PRONE, t: 28, c: 1, A: [34, 43], EB: 'back' }, { ...PRONE, t: 40, c: 1.5, A: [33.5, 43], EB: 'back' });
      case 'downdog': return hold({ h: [29.5, 27.5], t: 118, A: [47, 43], F: [22, 43], EB: 'back' }, { h: [29, 27], t: 120, A: [47, 43], F: [22, 43], EB: 'back' });
      case 'catcow': return mv('side', [{ ...QUAD, c: -2, nk: 35, d: 900, w: 400 }, { ...QUAD, c: 2.2, nk: -25, d: 900, w: 400 }]);
      case 'couch': return hold({ h: [23, 34], t: -4, A: KN(1, -1, -1.5), EB: 'down', f: [[17.5, 30], [35, FL]], kb: ['down', 'fwd'] }, { h: [23.5, 34.3], t: -8, A: KN(1, -1, -1.5), EB: 'down', f: [[17.5, 30], [35, FL]], kb: ['down', 'fwd'] }, { props: [{ k: 'wall', x: 15 }] });
      case 'flexor': return hold({ h: [27, 33.5], t: 0, A: [28, 9], f: [[19, 42.5], [36, FL]], kb: ['down', 'fwd'], ft: [180, null] }, { h: [29, 34.5], t: -6, A: [27.5, 9.5], f: [[19, 42.5], [36, FL]], kb: ['down', 'fwd'], ft: [180, null] });
      case 'pigeon': return hold({ h: [26, 37.5], t: 10, A: [34, 43], EB: 'back', lg: [[40, 170], null], f: [null, [9, 42.5]], ft: [null, 180] }, { h: [26, 38], t: 65, A: [42, 43], EB: 'back', lg: [[40, 170], null], f: [null, [9, 42.5]], ft: [null, 180] });
      case 'fig4': return hold({ ...SUP, lg: [[-50, 160], [-90, 0]], a: [KN(1, -2, 1), KN(1, -2, 1)], EB: 'down' }, { ...SUP, lg: [[-60, 150], [-100, -10]], a: [KN(1, -2, 1), KN(1, -2, 1)], EB: 'down' });
      case 'hams': return hold({ ...SUPL, lg: [[-75, -75], null], f: [null, [45, 42.2]], a: [KN(0, -1, 2), KN(0, -1, 2)] }, { ...SUPL, lg: [[-88, -88], null], f: [null, [45, 42.2]], a: [KN(0, -1, 2), KN(0, -1, 2)] });
      case 'fold': return hold({ ...FLOORSIT, t: 25, A: KN(0, 1, -1), EB: 'down' }, { ...FLOORSIT, t: 62, c: -1.5, A: AK(0, -1, -2), EB: 'down' });
      case 'butterfly': return mv('front', [{ h: [cx, 40], t: 0, F: [32.5, 43], LL: 0.85, kb: ['out', 'out'], a: pair(cx, [32, 41]), d: 900, w: 1300 }, { h: [cx, 40], t: 0, F: [32.5, 43], LL: 0.78, kb: ['out', 'out'], a: pair(cx, [32, 41]), d: 900, w: 300 }], { hold: true });
      case 'frog': return hold({ ...QUAD, h: [22, 35], t: 80, A: [36, 43] }, { ...QUAD, h: [20.5, 35.5], t: 84, A: [36, 43] });
      case 'baby': return hold({ ...SUP, lg: [[-120, -85], [-120, -85]], A: AK(0, -1, 1), EB: 'down' }, { ...SUP, lg: [[-125, -88], [-125, -88]], A: AK(0, -1, 1), EB: 'down' });
      case 'twist': return hold({ ...SUP, lg: [[-60, 60], null], f: [null, [45, 42.2]], ang: [[180, 180], [180, 180]] }, { ...SUP, lg: [[-30, 70], null], ll: [0.75, 1], f: [null, [45, 42.2]], ang: [[180, 180], [180, 180]] });
      case 'scorpion': return mv('side', [{ ...PRONE, ANG: [0, 0], d: 700, w: 200 }, { ...PRONE, ANG: [0, 0], lg: [[200, 255], null], f: [null, [7, 42.2]], d: 700, w: 400 }]);
      case 'thread': return hold({ ...QUAD, ang: [[105, 175], null], a: [null, [35.6, 43]], t: 82 }, { ...QUAD, ang: [[110, 180], null], a: [null, [35.6, 43]], t: 86 });
      case 'openbook': return mv('side', [{ h: [28, 40], t: -90, f: [[36, 41], [36, 42.5]], kb: ['up', 'up'], ang: [[2, 2], [2, 2]], d: 700, w: 200 }, { h: [28, 40], t: -90, f: [[36, 41], [36, 42.5]], kb: ['up', 'up'], ang: [[-90, -90], [2, 2]], d: 700, w: 100 }, { h: [28, 40], t: -90, f: [[36, 41], [36, 42.5]], kb: ['up', 'up'], ang: [[178, 178], [2, 2]], d: 700, w: 500 }]);
      case 'wgs': return mv('side', [{ h: [27.5, 35.5], t: 40, f: [[37, FL], [18, 41.8]], ft: [null, 55], kb: ['fwd', 'down'], a: [[35, 43], [35, 43]], EB: 'back', d: 700, w: 200 }, { h: [27.5, 36], t: 65, f: [[37, FL], [18, 41.8]], ft: [null, 55], kb: ['fwd', 'down'], a: [AK(0, -2, -2), [35, 43]], eb: ['down', 'back'], d: 700, w: 300 }, { h: [27.5, 36], t: 45, f: [[37, FL], [18, 41.8]], ft: [null, 55], kb: ['fwd', 'down'], ang: [[-88, -88], null], a: [null, [35, 43]], eb: ['down', 'back'], d: 700, w: 400 }]);
      case 'inchworm': return mv('side', [{ ...STAND, d: 600, w: 200 }, { h: [29, 26.5], t: 125, A: [37, 43], F: [30, FL], EB: 'back', d: 700, w: 100 }, { h: [28, 31], t: 95, A: [41, 43], F: [24, FL], EB: 'back', d: 500, w: 0 }, { ...PLANK, d: 600, w: 300 }, { h: [28, 31], t: 95, A: [41, 43], F: [24, FL], EB: 'back', d: 600, w: 0 }, { h: [29, 26.5], t: 125, A: [37, 43], F: [30, FL], EB: 'back', d: 500, w: 100 }]);
      case 'quad': return hold({ ...STAND, f: [[30, FL], [24, 28]], kb: ['fwd', 'down'], a: [S(9, 3), AK(1, 0.5, 0)], eb: ['down', 'down'] }, { ...STAND, t: 4, f: [[30, FL], [23, 28]], kb: ['fwd', 'down'], a: [S(9, 3), AK(1, 0.5, 0)], eb: ['down', 'down'] });
      case 'calf': return hold({ h: [30.5, 27.5], t: 30, A: [51, 18], EB: 'down', f: [[39, FL], [21, FL]], kb: ['fwd', 'fwd'] }, { h: [31.5, 28], t: 34, A: [51, 18], EB: 'down', f: [[39, FL], [21, FL]], kb: ['fwd', 'fwd'] }, { props: [{ k: 'wall', x: 52, side: 'right' }] });
      case 'rockback': return mv('side', [{ ...QUAD, d: 700, w: 200 }, { ...QUAD, h: [20, 35], t: 84, d: 800, w: 400 }]);
      case 'sleeper': return hold({ h: [32, 40], t: -90, f: [[46, 41], [46, 42.5]], ang: [[-90, 180], null], a: [null, HD(-1, -6)] }, { h: [32, 40], t: -90, f: [[46, 41], [46, 42.5]], ang: [[-90, 170], null], a: [null, HD(-1, -6)] }, { props: [{ k: 'mat', x0: 6, x1: 58 }] });
      case 'deepsquat': return hold({ h: [25, 38.5], t: 30, A: S(5, 5), F: [30, FL] }, { h: [25, 38.8], t: 28, A: S(5, 5), F: [30, FL] });
      case '9090': return mv('front', [{ h: [cx, 40], t: 4, F: [39, 43], LL: 0.7, kb: ['out', 'out'], a: pair(cx, [36, 34]), d: 800, w: 400 }, { h: [cx, 40], t: -4, F: [24, 43], LL: 0.7, kb: ['out', 'out'], a: pair(cx, [26, 34]), d: 800, w: 400 }]);
      case 'wrist': return hold({ ...STAND, ang: [[-2, -2], null], a: [null, S(13, 0)] }, { ...STAND, ang: [[-2, -4], null], a: [null, S(12.5, -1)] });
      case 'rollback': return mv('side', [{ h: [30, 35], t: -105, F: [38, FL], A: HD(0.5, -1.5), EB: 'up', o: { roller: [22, 39.5] }, d: 900, w: 100 }, { h: [26, 35], t: -105, F: [36, FL], A: HD(0.5, -1.5), EB: 'up', o: { roller: [24, 39.5] }, d: 900, w: 100 }], {});
      case 'rollquad': return mv('side', [{ ...ELBOWS, h: [26, 36.5], F: [10, 39], o: { roller: [22, 40.5] }, d: 900, w: 100 }, { ...ELBOWS, h: [22, 36.5], A: [43, 42.6], F: [6, 39], o: { roller: [27, 40.5] }, d: 900, w: 100 }]);
      case 'ball': return mv('side', [{ ...STAND, h: [24, 26.5], t: -2, A: HP(1, 1), o: { ball: [20.8, 18, 1.2] }, d: 700, w: 100 }, { ...STAND, h: [24, 28], t: -2, F: [28, FL], A: HP(1, 1), o: { ball: [20.8, 21, 1.2] }, d: 700, w: 100 }], { props: [{ k: 'wall', x: 19 }] });
      case 'yoga': return mv('side', [{ ...STAND, ANG: [-92, -92], d: 700, w: 300 }, { h: [29, 26.5], t: 125, A: [37, 43], F: [30, FL], EB: 'back', d: 700, w: 300 }, { ...PLANK, d: 600, w: 300 }, { ...PRONE, t: 40, c: 1.5, A: [33.5, 43], EB: 'back', d: 600, w: 400 }, { h: [29.5, 27.5], t: 118, A: [47, 43], F: [22, 43], EB: 'back', d: 700, w: 500 }]);
      case 'heelslide': return mv('side', [{ ...SUPL, d: 800, w: 200 }, { ...SUPL, f: [[35, 42.5], [45, 42.2]], ft: [0, -90], kb: ['up', 'up'], d: 800, w: 300 }]);
      case 'quadset': return hold({ ...SUPL }, { ...SUPL, f: [[45, 42.6], [45, 42.2]] });
      case 'slr': return mv('side', [{ ...SUP, lg: [[0, 0], null], f: [null, [36.5, 42.5]], d: 800, w: 200 }, { ...SUP, lg: [[-40, -40], null], f: [null, [36.5, 42.5]], d: 700, w: 400 }]);
      case 'squeeze': return hold({ ...SUP, o: { ball: [33, 33, 2.4] } }, { ...SUP, o: { ball: [33, 33, 2.1] } });
      case 'ankle': return mv('side', [{ ...FLOORSIT, A: HP(-3, 1), d: 500, w: 100 }, { ...FLOORSIT, A: HP(-3, 1), ft: [-50, -90], d: 400, w: 200 }, { ...FLOORSIT, A: HP(-3, 1), d: 400, w: 100 }, { ...FLOORSIT, A: HP(-3, 1), ft: [-125, -90], d: 400, w: 200 }], { gear: { k: 'band', from: 'feet', one: true, anchor: [58, 38] }, props: [{ k: 'post', x: 58, y: 34 }] });
      case 'circles': return mv('side', [{ ...SEAT, lg: [[-2, -2], null], f: [null, [33, FL]], ft: [-60, null], d: 300, w: 0 }, { ...SEAT, lg: [[-2, -2], null], f: [null, [33, FL]], ft: [-90, null], d: 300, w: 0 }, { ...SEAT, lg: [[-2, -2], null], f: [null, [33, FL]], ft: [-120, null], d: 300, w: 0 }, { ...SEAT, lg: [[-2, -2], null], f: [null, [33, FL]], ft: [-90, null], d: 300, w: 0 }], { props: [SEATP] });
      case 'serratus': {   // standing punch against a band from behind: reach past straight arms
        const c = cableTo('band', 5, 16);
        const st = { h: [30, 26], t: 4, f: [[35, FL], [24, 42]], ft: [null, 45] };
        return mv('side', [{ ...st, A: S(12, 0.5), d: 600, w: 250 }, { ...st, t: 7, A: S(14, 0.5), AL: 1.12, d: 450, w: 400 }], { props: c.props, gear: c.gear });
      }
      default: return hold({ ...STAND }, { ...STAND, h: [30, 26.3] });
    }
  },
};

// ======================================================================= which movement each exercise uses
// Rules are checked top to bottom against "id name" (lower case); the first match wins.
const R = (re, m, o = {}) => [re, m, o];
const RULES = [
  // ---- grip, carries and neck (before curls/raises catch the words)
  R(/wrist roller/, 'grip', { kind: 'roller' }),
  R(/hand gripper/, 'grip', { kind: 'gripper' }),
  R(/plate pinch/, 'grip', { kind: 'pinch' }),
  R(/rice bucket/, 'grip', { kind: 'bucket' }),
  R(/towel scrunch/, 'grip', { kind: 'towel' }),
  R(/behind-the-back wrist/, 'curl', { kind: 'btb' }),
  R(/wrist curl/, 'curl', { kind: 'wrist' }),
  R(/wrist stretch/, 'stretch', { kind: 'wrist' }),
  R(/farmer march/, 'march', {}),
  R(/farmer|trap bar carry/, 'carry', { kind: 'farmer' }),
  R(/suitcase carry/, 'carry', { kind: 'suitcase' }),
  R(/overhead carry|waiter walk/, 'carry', { kind: 'overhead' }),
  R(/bear hug carry/, 'carry', { kind: 'hug' }),
  R(/ruck/, 'carry', { kind: 'ruck' }),
  R(/hiking/, 'carry', { kind: 'ruck', t: 8 }),
  R(/^walk |^walking |treadmill/, 'carry', { kind: 'walk' }),
  R(/behind the neck/, 'ohp', { behind: true }),
  R(/neck flexion/, 'neck', { kind: 'flex' }),
  R(/neck extension/, 'neck', { kind: 'ext' }),
  R(/neck side raise/, 'neck', { kind: 'side' }),
  R(/chin tuck/, 'neck', { kind: 'tuck' }),
  R(/neck stretch/, 'neck', { kind: 'stretch' }),
  R(/neck/, 'neck', { kind: 'band' }),
  R(/dead hang/, 'pullup', { static: true }),
  R(/towel hang/, 'pullup', { static: true, towel: true }),
  // ---- Olympic lifts and power
  R(/clean and jerk/, 'oly', { kind: 'cj' }),
  R(/clean pull/, 'oly', { kind: 'pull' }),
  R(/high pull/, 'oly', { kind: 'highpull' }),
  R(/power shrug/, 'shrug', { power: true }),
  R(/kettlebell clean|kb-clean/, 'oly', { kind: 'kbclean' }),
  R(/kettlebell snatch|kb-snatch/, 'oly', { kind: 'kbsnatch' }),
  R(/dumbbell snatch|db-snatch/, 'oly', { kind: 'dbsnatch' }),
  R(/dumbbell hang clean|db-clean/, 'oly', { kind: 'dbclean' }),
  R(/hang power clean/, 'oly', { kind: 'clean', hang: true, power: true }),
  R(/hang (power )?snatch/, 'oly', { kind: 'snatch', hang: true, power: true }),
  R(/power clean/, 'oly', { kind: 'clean', power: true }),
  R(/power snatch/, 'oly', { kind: 'snatch', power: true }),
  R(/^clean |\bclean$/, 'oly', { kind: 'clean' }),
  R(/^snatch /, 'oly', { kind: 'snatch' }),
  R(/sandbag to shoulder/, 'oly', { kind: 'sandbag' }),
  R(/tire flip/, 'oly', { kind: 'tire' }),
  R(/push jerk/, 'ohp', { push: 'jerk' }),
  R(/split jerk/, 'ohp', { push: 'split' }),
  R(/push press/, 'ohp', { push: 'press' }),
  R(/landmine punch/, 'ohp', { lm: true, punch: true }),
  R(/thruster|circuit training/, 'thruster'),
  R(/single-arm kettlebell swing|sa-kb-swing/, 'swing', { one: true }),
  R(/kettlebell swing|kb-swing/, 'swing'),
  R(/trap bar jump/, 'squat', { jump: true, hold: 'sides' }),
  R(/jump squat/, 'squat', { jump: true }),
  R(/split squat jump|split-jump/, 'lunge', { kind: 'jump' }),
  R(/box jump/, 'jump', { kind: /seated/ }),
  R(/seated box jump/, 'jump', { kind: 'seated' }),
  R(/depth jump/, 'jump', { kind: 'depth' }),
  R(/broad jump/, 'jump', { kind: 'broad' }),
  R(/hurdle hop/, 'jump', { kind: 'hurdle' }),
  R(/lateral bound|skater/, 'jump', { kind: 'lateral' }),
  R(/single-leg hop|sl-hop/, 'jump', { kind: 'single', scroll: true }),
  R(/pogo/, 'jump', { kind: 'pogo' }),
  R(/tuck jump/, 'jump', { kind: 'tuck' }),
  R(/vertical jump/, 'jump', { kind: 'vertical' }),
  R(/bounding/, 'run', { t: 8, knee: 3, speed: 34 }),
  R(/chest pass/, 'throw', { kind: 'pass' }),
  R(/overhead backward toss/, 'throw', { kind: 'toss' }),
  R(/rotational throw/, 'throw', { kind: 'rot' }),
  R(/scoop toss/, 'throw', { kind: 'scoop' }),
  R(/side slam/, 'twist', { kind: 'sideslam' }),
  R(/ball slam|med ball slam/, 'throw', { kind: 'slam' }),
  R(/wall ball/, 'throw', { kind: 'wallball' }),
  R(/sledgehammer/, 'throw', { kind: 'slam' }),
  R(/clap push|plyo/, 'pushup', { kind: 'clap' }),
  // ---- D-line drills and conditioning
  R(/resisted sprint/, 'run', { resist: true }),
  R(/\bchute/, 'getoff', { chute: true }),
  R(/ball-snap|snap reaction/, 'getoff', { snap: true }),
  R(/3-point|get-off|sprint start|football practice/, 'getoff'),
  R(/bag drill|shed/, 'dline', { kind: 'shed' }),
  R(/bull rush|long-arm/, 'dline', { kind: 'punch' }),
  R(/hand fighting/, 'dline', { kind: 'swim' }),
  R(/pass rush/, 'dline', { kind: 'rip' }),
  R(/wrestling/, 'dline', { kind: 'wrestle' }),
  R(/sled drive/, 'sled', { kind: 'drive' }),
  R(/sled push/, 'sled', { kind: 'push' }),
  R(/sled pull/, 'sled', { kind: 'pull' }),
  R(/resisted sprint/, 'run', { resist: true }),
  R(/mirror drill|pro agility/, 'shuffle'),
  R(/agility ladder/, 'shuffle', { ladder: true }),
  R(/carioca/, 'shuffle', { carioca: true }),
  R(/bear crawl/, 'plank', { kind: 'crawl' }),
  R(/crab walk/, 'plank', { kind: 'crab' }),
  R(/stadium|bleacher|stair/, 'stairs'),
  R(/sprint|gasser|shuttle|tempo run|l-drill|running|track practice/, 'run', {}),
  R(/hiit/, 'inplace', { kind: 'highknees' }),
  R(/high knees/, 'inplace', { kind: 'highknees' }),
  R(/butt kick/, 'inplace', { kind: 'buttkicks' }),
  R(/a-skip|b-skip|skips/, 'inplace', { kind: 'askip' }),
  R(/jumping jack/, 'inplace', { kind: 'jacks' }),
  R(/jump rope/, 'jumprope'),
  R(/burpee/, 'burpee'),
  R(/battle rope/, 'ropes'),
  R(/boxing/, 'sport', { kind: 'box' }),
  R(/basketball/, 'sport', { kind: 'shoot' }),
  R(/soccer/, 'sport', { kind: 'kick' }),
  R(/tennis/, 'sport', { kind: 'tennis' }),
  R(/volleyball/, 'sport', { kind: 'spike' }),
  R(/air bike/, 'bike', { air: true }),
  R(/arm bike|ube/, 'armbike'),
  R(/cycling|stationary bike/, 'bike'),
  R(/elliptical/, 'ellip'),
  R(/rowing machine/, 'rower'),
  R(/ski erg/, 'skierg'),
  R(/swimming/, 'swim'),
  // ---- mobility and rehab
  R(/across-chest/, 'stretch', { kind: 'chest' }),
  R(/overhead tricep stretch/, 'stretch', { kind: 'tri' }),
  R(/doorway/, 'stretch', { kind: 'doorway' }),
  R(/lat stretch/, 'stretch', { kind: 'lat' }),
  R(/child's pose/, 'stretch', { kind: 'child' }),
  R(/cobra/, 'stretch', { kind: 'cobra' }),
  R(/downward dog/, 'stretch', { kind: 'downdog' }),
  R(/cat-cow/, 'stretch', { kind: 'catcow' }),
  R(/couch stretch/, 'stretch', { kind: 'couch' }),
  R(/hip flexor stretch/, 'stretch', { kind: 'flexor' }),
  R(/hip flexor march/, 'march', { band: true }),
  R(/pigeon/, 'stretch', { kind: 'pigeon' }),
  R(/figure-4/, 'stretch', { kind: 'fig4' }),
  R(/hamstring stretch/, 'stretch', { kind: 'hams' }),
  R(/forward fold/, 'stretch', { kind: 'fold' }),
  R(/butterfly/, 'stretch', { kind: 'butterfly' }),
  R(/frog stretch/, 'stretch', { kind: 'frog' }),
  R(/happy baby/, 'stretch', { kind: 'baby' }),
  R(/spinal twist/, 'stretch', { kind: 'twist' }),
  R(/scorpion/, 'stretch', { kind: 'scorpion' }),
  R(/thread the needle/, 'stretch', { kind: 'thread' }),
  R(/open book/, 'stretch', { kind: 'openbook' }),
  R(/world's greatest/, 'stretch', { kind: 'wgs' }),
  R(/inchworm/, 'stretch', { kind: 'inchworm' }),
  R(/leg swing/, 'inplace', { kind: 'legswing' }),
  R(/hip circles|cars\b/, 'inplace', { kind: 'hipcircle' }),
  R(/ankle circle/, 'stretch', { kind: 'circles' }),
  R(/arm circle/, 'inplace', { kind: 'armcircle' }),
  R(/quad stretch/, 'stretch', { kind: 'quad' }),
  R(/calf stretch/, 'stretch', { kind: 'calf' }),
  R(/rock-back/, 'stretch', { kind: 'rockback' }),
  R(/sleeper/, 'stretch', { kind: 'sleeper' }),
  R(/deep squat hold/, 'stretch', { kind: 'deepsquat' }),
  R(/90\/90|hip mobility circuit/, 'stretch', { kind: '9090' }),
  R(/frankenstein/, 'inplace', { kind: 'frank' }),
  R(/knee hug/, 'inplace', { kind: 'kneehug' }),
  R(/lunge with twist/, 'lunge', { kind: 'twist' }),
  R(/foam roll it|foam roll quad|it band/, 'stretch', { kind: 'rollquad' }),
  R(/foam rolling/, 'stretch', { kind: 'rollback' }),
  R(/lacrosse/, 'stretch', { kind: 'ball' }),
  R(/yoga/, 'stretch', { kind: 'yoga' }),
  R(/heel slide/, 'stretch', { kind: 'heelslide' }),
  R(/quad sets/, 'stretch', { kind: 'quadset' }),
  R(/straight leg raise/, 'stretch', { kind: 'slr' }),
  R(/ball squeeze/, 'stretch', { kind: 'squeeze' }),
  R(/ankle 4-way/, 'stretch', { kind: 'ankle' }),
  R(/serratus/, 'stretch', { kind: 'serratus' }),
  R(/terminal knee/, 'inplace', { kind: 'tke' }),
  R(/bosu single-leg ball throw/, 'inplace', { kind: 'balance', bosu: true, throw: true }),
  R(/bosu single-leg balance/, 'inplace', { kind: 'balance', bosu: true }),
  R(/single-leg balance/, 'inplace', { kind: 'balance' }),
  R(/star excursion|y-balance/, 'inplace', { kind: 'star' }),
  R(/shoulder blade squeeze/, 'inplace', { kind: 'bladesq' }),
  R(/shoulder pass-through/, 'raise', { kind: 'wallslide' }),
  R(/wall slide/, 'raise', { kind: 'wallslide' }),
  R(/y-t-w/, 'raise', { kind: 'ytw' }),
  R(/clamshell/, 'sidelying', { clam: true }),
  R(/side-lying hip abduction/, 'sidelying'),
  R(/fire hydrant/, 'glutekick', { quad: true, hydrant: true }),
  R(/donkey kick|quadruped hip extension/, 'glutekick', { quad: true }),
  R(/monster walk/, 'bandwalk', { monster: true }),
  R(/lateral band walk|side steps/, 'bandwalk'),
  R(/hip hike|pelvic drop/, 'hiphike'),
  R(/spanish squat/, 'squat', { depth: 'half', static: true, band: true }),
  R(/mini squat/, 'squat', { depth: 'mini' }),
  R(/bosu squat/, 'squat', { bosu: true, depth: 'half' }),
  R(/step-down/, 'stepdown'),
  R(/lateral step-up/, 'latstep'),
  R(/eccentric heel drop/, 'calf', { ecc: true, single: true }),
  R(/tibialis/, 'tib'),
  R(/internal rotation/, 'raise', { kind: 'introt' }),
  R(/external rotation/, 'raise', { kind: 'extrot' }),
  R(/copenhagen/, 'plank', { kind: 'copen' }),
  R(/bird dog/, 'plank', { kind: 'birddog' }),
  R(/bear hold elbow/, 'plank', { kind: 'bear', touch: true }),
  R(/bear plank/, 'plank', { kind: 'bear' }),
  R(/glute bridge march/, 'bridge', { march: true }),
  R(/single-leg glute bridge/, 'bridge', { single: true }),
  R(/frog pump/, 'bridge', { frog: true }),
  R(/barbell glute bridge/, 'bridge', { g: 'bb' }),
  R(/glute bridge/, 'bridge'),
  R(/single-leg hip thrust/, 'thrust', { single: true }),
  R(/hip thrust/, 'thrust'),
  R(/single-leg rdl|single-leg dumbbell rdl|single-leg romanian/, 'rdl', { single: true }),
  // ---- core
  R(/ab wheel/, 'plank', { kind: 'wheel' }),
  R(/stir the pot/, 'plank', { kind: 'stirpot' }),
  R(/stability ball pike|knee tuck/, 'plank', { kind: 'balltuck' }),
  R(/stability ball crunch/, 'crunch', { kind: 'ball' }),
  R(/dragon flag/, 'plank', { kind: 'dragon' }),
  R(/(^| )l-sit/, 'plank', { kind: 'lsit' }),
  R(/superman/, 'plank', { kind: 'superman', hold: true }),
  R(/plank up-down/, 'plank', { kind: 'updown' }),
  R(/shoulder taps/, 'plank', { kind: 'taps' }),
  R(/mountain climber/, 'plank', { kind: 'climbers' }),
  R(/weighted plank/, 'plank', { kind: 'weighted' }),
  R(/side plank|plank \/ side/, 'plank', { kind: 'side' }),
  R(/plank/, 'plank'),
  R(/cable crunch/, 'crunch', { kind: 'cable' }),
  R(/ab crunch machine/, 'crunch', { kind: 'machine' }),
  R(/decline sit-up/, 'crunch', { kind: 'decline', situp: true }),
  R(/decline crunch/, 'crunch', { kind: 'decline' }),
  R(/heel touch/, 'crunch', { kind: 'heel' }),
  R(/bicycle/, 'crunch', { kind: 'bicycle' }),
  R(/reverse crunch/, 'crunch', { kind: 'reverse' }),
  R(/toe touch/, 'crunch', { kind: 'toes' }),
  R(/v-up|jackknife/, 'crunch', { kind: 'vup' }),
  R(/hollow rock/, 'crunch', { kind: 'hollow', rock: true }),
  R(/hollow/, 'crunch', { kind: 'hollow' }),
  R(/dead bug/, 'crunch', { kind: 'deadbug' }),
  R(/flutter/, 'crunch', { kind: 'flutter' }),
  R(/scissor/, 'crunch', { kind: 'scissor' }),
  R(/windshield/, 'crunch', { kind: 'wipers' }),
  R(/lying leg raise/, 'crunch', { kind: 'legraise' }),
  R(/oblique crunch/, 'crunch', { kind: 'oblique' }),
  R(/sit-up/, 'crunch', { kind: 'situp' }),
  R(/crunch/, 'crunch'),
  R(/captain/, 'hangraise', { chair: true }),
  R(/toes-to-bar/, 'hangraise', { kind: 'ttb' }),
  R(/hanging knee/, 'hangraise', { kind: 'knee' }),
  R(/hanging leg/, 'hangraise', { kind: 'leg' }),
  R(/russian twist/, 'twist', { kind: 'russian' }),
  R(/landmine rotation|rainbow/, 'twist', { kind: 'lm' }),
  R(/woodchop/, 'twist', { kind: 'chop' }),
  R(/cable lift|low-to-high chop/, 'twist', { kind: 'lift' }),
  R(/pallof hold/, 'twist', { kind: 'pallof', hold: true }),
  R(/pallof/, 'twist', { kind: 'pallof' }),
  R(/side bend/, 'twist', { kind: 'sidebend' }),
  R(/windmill/, 'twist', { kind: 'windmill' }),
  R(/turkish/, 'getup'),
  // ---- legs
  R(/wall sit/, 'wallsit'),
  R(/sissy/, 'squat', { depth: 'sissy', hold: 'fwd' }),
  R(/pistol/, 'pistol'),
  R(/cossack/, 'cossack'),
  R(/box squat/, 'squat', { box: true, hold: 'back' }),
  R(/paused squat/, 'squat', { pause: true, hold: 'back' }),
  R(/front squat/, 'squat', { hold: 'front' }),
  R(/overhead squat/, 'squat', { hold: 'oh' }),
  R(/zercher/, 'squat', { hold: 'zercher' }),
  R(/goblet/, 'squat', { hold: 'goblet' }),
  R(/sumo dumbbell squat/, 'squat', { hold: 'sides' }),
  R(/landmine squat/, 'squat', { hold: 'chest' }),
  R(/belt squat/, 'squat', { hold: 'fwd', depth: 'full' }),
  R(/hack squat|pendulum/, 'squat', { hold: 'pad' }),
  R(/air squat/, 'squat', { hold: 'fwd' }),
  R(/bulgarian/, 'lunge', { kind: 'bulg' }),
  R(/split squat/, 'lunge', {}),
  R(/squat/, 'squat'),
  R(/curtsy/, 'latlunge', { curtsy: true }),
  R(/lateral lunge/, 'latlunge'),
  R(/deficit reverse lunge/, 'lunge', { kind: 'deficit' }),
  R(/reverse lunge/, 'lunge', { kind: 'rev' }),
  R(/walking lunge/, 'lunge', { kind: 'walk' }),
  R(/forward lunge|bodyweight lunges|barbell lunge/, 'lunge', { kind: 'fwd' }),
  R(/split squat/, 'lunge', {}),
  R(/step-up/, 'stepup', { knee: true }),
  R(/seated calf/, 'calf', { seated: true }),
  R(/leg press calf/, 'calf', { press: true }),
  R(/donkey calf/, 'calf', { donkey: true }),
  R(/single-leg calf/, 'calf', { single: true }),
  R(/calf raise/, 'calf'),
  R(/single-leg leg extension/, 'legext', { single: true }),
  R(/leg extension/, 'legext'),
  R(/seated leg curl/, 'legcurl', { kind: 'seated' }),
  R(/standing single-leg curl/, 'legcurl', { kind: 'standing' }),
  R(/band hamstring curl/, 'legcurl', { kind: 'floor' }),
  R(/slider|ball leg curl/, 'legcurl', { kind: 'slider' }),
  R(/leg curl/, 'legcurl', { kind: 'lying' }),
  R(/reverse nordic/, 'nordic', { reverse: true }),
  R(/glute-ham/, 'nordic', { ghd: true }),
  R(/nordic/, 'nordic'),
  R(/single-leg leg press/, 'legpress', { single: true }),
  R(/leg press/, 'legpress'),
  R(/hip adduction|cable hip adduction/, 'X_add'),
  R(/hip abduction/, 'X_abd'),
  R(/glute kickback/, 'glutekick'),
  R(/reverse hyper/, 'revhyper'),
  R(/back extension/, 'backext'),
  R(/good morning/, 'goodmorning'),
  R(/pull-through/, 'pullthrough'),
  R(/romanian|rdl\b/, 'rdl'),
  R(/stiff-leg/, 'deadlift', { stiff: true }),
  R(/rack pull/, 'deadlift', { rack: true }),
  R(/deficit deadlift/, 'deadlift', { deficit: true }),
  R(/deadlift/, 'deadlift'),
  // ---- upper body
  R(/muscle-up/, 'muscleup'),
  R(/rope climb/, 'rope'),
  R(/scapular pull/, 'pullup', { scap: true }),
  R(/negative pull/, 'pullup', { neg: true }),
  R(/band-assisted pull/, 'pullup', { band: true }),
  R(/assisted (chin|pull)/, 'pullup', { assist: true }),
  R(/pull-up|chin-up/, 'pullup'),
  R(/straight-arm pulldown|rope cable pullover/, 'pulldown', { straight: true }),
  R(/dumbbell pullover/, 'pulldown', { pullover: true }),
  R(/band lat pulldown/, 'pulldown', { kneel: true }),
  R(/single-arm lat pulldown/, 'pulldown', { one: true }),
  R(/pulldown/, 'pulldown'),
  R(/face pull/, 'raise', { kind: 'face' }),
  R(/pull-apart/, 'raise', { kind: 'apart' }),
  R(/upright row/, 'raise', { kind: 'upright' }),
  R(/y raise/, 'raise', { kind: 'y' }),
  R(/one-arm db row|kroc row|kettlebell row/, 'row', { kind: 'one' }),
  R(/chest-supported/, 'row', { kind: 'chest' }),
  R(/seal row/, 'row', { kind: 'seal' }),
  R(/iso-lateral row/, 'row', { kind: 'iso' }),
  R(/seated machine row/, 'row', { kind: 'machine' }),
  R(/single-arm cable row/, 'row', { kind: 'cable', one: true }),
  R(/cable row/, 'row', { kind: 'cable' }),
  R(/inverted row/, 'row', { kind: 'inverted' }),
  R(/ring \/ trx row|trx/, 'row', { kind: 'trx' }),
  R(/band row/, 'row', { kind: 'band' }),
  R(/renegade/, 'row', { kind: 'renegade' }),
  R(/pendlay/, 'row', { kind: 'pendlay' }),
  R(/yates/, 'row', { kind: 'yates' }),
  R(/meadows|one-arm landmine row/, 'row', { kind: 'meadows', one: true }),
  R(/rear delt row/, 'row', {}),
  R(/row/, 'row'),
  R(/shrug/, 'shrug'),
  R(/high cable curl/, 'curl', { kind: 'high' }),
  R(/bayesian/, 'curl', { kind: 'bayes' }),
  R(/concentration/, 'curl', { kind: 'conc' }),
  R(/preacher/, 'curl', { kind: 'preacher' }),
  R(/spider curl/, 'curl', { kind: 'spider' }),
  R(/incline (dumbbell|hammer) curl/, 'curl', { kind: 'incline', hammer: /hammer/ }),
  R(/drag curl/, 'curl', { kind: 'drag' }),
  R(/21s/, 'curl', { kind: '21s' }),
  R(/alternating/, 'curl', { alt: true }),
  R(/seated dumbbell curl/, 'curl', { kind: 'seated' }),
  R(/machine bicep/, 'curl', { kind: 'preacher' }),
  R(/hammer curl/, 'curl', { hammer: true }),
  R(/waiter curl/, 'curl', { one: true }),
  R(/plate curl/, 'curl', { g: 'plate' }),
  R(/curl/, 'curl'),
  R(/single-arm cable pushdown/, 'tricep', { kind: 'pushdown', one: true }),
  R(/pushdown/, 'tricep', { kind: 'pushdown' }),
  R(/single-arm overhead dumbbell/, 'tricep', { kind: 'oh', one: true }),
  R(/overhead tricep extension|overhead extension/, 'tricep', { kind: 'oh' }),
  R(/tate press/, 'tricep', { kind: 'skull', tate: true }),
  R(/incline skull/, 'tricep', { kind: 'skull', incline: true }),
  R(/decline skull/, 'tricep', { kind: 'skull', decline: true }),
  R(/skull crusher/, 'tricep', { kind: 'skull' }),
  R(/kickback/, 'tricep', { kind: 'kickback' }),
  R(/tricep extension machine/, 'tricep', { kind: 'machine' }),
  R(/bodyweight tricep extension/, 'dip', { bwext: true }),
  R(/jm press/, 'bench', { kind: 'jm' }),
  R(/seated dip machine/, 'dip', { machine: true }),
  R(/feet-elevated bench dip/, 'dip', { bench: true, feet: true }),
  R(/bench dip/, 'dip', { bench: true }),
  R(/assisted dip/, 'dip', { assist: true }),
  R(/ring dip/, 'dip', { rings: true }),
  R(/dip/, 'dip'),
  R(/wall handstand/, 'pushup', { kind: 'handstand' }),
  R(/handstand push/, 'pushup', { kind: 'hspu' }),
  R(/feet-elevated pike/, 'pushup', { kind: 'fepike' }),
  R(/pike push/, 'pushup', { kind: 'pike' }),
  R(/knee push/, 'pushup', { kind: 'knee' }),
  R(/incline push/, 'pushup', { kind: 'incline' }),
  R(/decline push/, 'pushup', { kind: 'decline' }),
  R(/wall push/, 'pushup', { kind: 'wall' }),
  R(/hindu/, 'pushup', { kind: 'hindu' }),
  R(/spiderman/, 'pushup', { kind: 'spider' }),
  R(/pseudo planche/, 'pushup', { kind: 'planche' }),
  R(/ring push/, 'pushup', { kind: 'ring' }),
  R(/banded push/, 'pushup', { kind: 'band' }),
  R(/push-up/, 'pushup'),
  R(/high-to-low/, 'fly', { dir: 'down' }),
  R(/low-to-high/, 'fly', { dir: 'up' }),
  R(/rear delt fly|reverse pec deck/, 'X_rear'),
  R(/pec deck/, 'fly', { deck: true }),
  R(/incline dumbbell fly/, 'fly', { lying: true, notes: ['Bench at 30° up from flat (a flat bench is 0°).'] }),
  R(/decline dumbbell fly/, 'fly', { lying: true, notes: ['Bench tilted 20° down from flat, head end low.'] }),
  R(/dumbbell fly/, 'fly', { lying: true }),
  R(/fly/, 'fly'),
  R(/svend/, 'chestpress', { svend: true }),
  R(/standing cable chest press/, 'chestpress', { standing: true }),
  R(/landmine chest press/, 'chestpress', { lm: true }),
  R(/incline machine chest/, 'chestpress', { incline: true }),
  R(/machine chest press/, 'chestpress'),
  R(/floor press/, 'bench', { kind: 'floor' }),
  R(/larsen/, 'bench', { kind: 'larsen' }),
  R(/incline (bench|db|dumbbell|neutral|press)|smith machine incline/, 'bench', { kind: 'incline' }),
  R(/decline (bench|dumbbell press)/, 'bench', { kind: 'decline' }),
  R(/paused bench/, 'bench', { pause: true }),
  R(/neutral-grip dumbbell press/, 'bench', { neutral: true }),
  R(/squeeze press/, 'bench', { squeeze: true }),
  R(/bench|spoto|board press|pin press/, 'bench'),
  R(/arnold/, 'ohp', { arnold: true }),
  R(/bradford/, 'ohp', { bradford: true }),
  R(/cuban/, 'ohp', { cuban: true }),
  R(/behind the neck/, 'ohp', { behind: true }),
  R(/z press/, 'ohp', { z: true }),
  R(/half-kneeling/, 'ohp', { lm: true, kneel: true }),
  R(/landmine press/, 'ohp', { lm: true }),
  R(/seated (barbell|dumbbell) (overhead|shoulder) press|machine shoulder press/, 'ohp', { seat: true }),
  R(/overhead press|shoulder press/, 'ohp'),
  R(/upright row/, 'raise', { kind: 'upright' }),
  R(/front raise/, 'raise', { kind: 'front' }),
  R(/lu raise/, 'raise', { kind: 'lu' }),
  R(/y raise/, 'raise', { kind: 'y' }),
  R(/scaption/, 'raise', { kind: 'scap' }),
  R(/machine lateral/, 'raise', { kind: 'machine' }),
  R(/leaning/, 'raise', { kind: 'lean' }),
  R(/seated dumbbell lateral/, 'raise', { kind: 'seated' }),
  R(/lateral raise/, 'raise', { kind: 'lat' }),
  R(/halo/, 'raise', { kind: 'halo' }),
  R(/kettlebell overhead press/, 'ohp'),
];

// A few names need a small extra decision
const SPECIAL = {
  X_add: (id) => (/cable/.test(id) ? ['hipcable', { add: true }] : ['abduct', { add: true }]),
  X_abd: (id) => (/cable/.test(id) ? ['hipcable', {}] : ['abduct', {}]),
  X_rear: (id, name) => (/pec deck|cable/.test(name) ? ['fly', { [/pec deck/.test(name) ? 'reverse' : 'rear']: true }] : ['raise', { kind: 'rear' }]),
};

// What's in the lifter's hands, from the exercise's equipment, its name and its how-to equipment code
export function gearOf(id, name, meta, code) {
  const n = name.toLowerCase();
  const eq = (meta && meta.eq) || 'body';
  if (/smith/.test(n)) return 'smith';
  if (eq === 'barbell') {
    if (/\bez\b/.test(n) || code === 'EZ') return 'ez';
    if (/trap bar|hex/.test(n) || code === 'HEX') return 'hex';
    if (/landmine|t-bar|meadows/.test(n) || code === 'LM') return 'lm';
    return 'bb';
  }
  if (eq === 'dumbbell') return code === 'DB1' || code === 'DB1B' || /single|one-arm|one arm|concentration|suitcase|waiter|goblet|sumo dumbbell|overhead carry|side bend|pullover/.test(n) ? 'db1' : 'db';
  if (eq === 'kettlebell') return code === 'KB2' || /double/.test(n) ? 'kb' : 'kb1';
  if (eq === 'cable') return 'cable';
  if (eq === 'band') return 'band';
  if (eq === 'machine') return 'machine';
  if (/med ball|wall ball|ball slam|medicine/.test(n) || code === 'MB') return 'mb';
  if (/plate/.test(n)) return 'plate';
  return 'none';
}

// The movement for one exercise: { m, o } or null when nothing fits (custom exercises we can't place)
export function moveFor(ex, meta, code) {
  const name = (ex.name || '').toLowerCase();
  const hay = `${ex.id} ${name}`;
  const g = gearOf(ex.id, ex.name || '', meta, code);
  for (const [re, m, o] of RULES) {
    if (!re.test(hay)) continue;
    let mm = m, oo = { ...o };
    if (SPECIAL[m]) [mm, oo] = SPECIAL[m](ex.id, name);
    for (const k of Object.keys(oo)) if (oo[k] instanceof RegExp) oo[k] = oo[k].test(hay) ? true : undefined;
    if (mm === 'jump' && oo.kind === true) oo.kind = 'seated';
    if (mm === 'jump' && oo.kind === undefined && /box jump/.test(hay)) oo.kind = 'box';
    return { m: mm, o: { g, ...oo } };
  }
  // custom exercises: fall back on the category
  const byCat = { Lower: 'squat', 'Upper Push': 'bench', 'Upper Pull': 'row', Shoulders: 'ohp', Arms: 'curl', Core: 'crunch', Power: 'jump', Cardio: 'run', Conditioning: 'run', 'D-Line Drills': 'getoff', Mobility: 'stretch', 'PT & Rehab': 'stretch', 'Neck & Grip': 'grip' }[ex.cat];
  return byCat ? { m: byCat, o: { g } } : null;
}

// The full demo for an exercise: key poses + props + gear + which muscles light up
// The lines under a demo that say what each angle is measured from ("Bench at 30° up from flat…"), then any notes.
export function angleLines(spec) {
  return [...new Set([...(spec.angles || []).map((a) => a.say).filter(Boolean), ...(spec.notes || [])])];
}

export function buildMove(ex, meta, code) {
  const mf = moveFor(ex, meta, code);
  if (!mf || !MOVES[mf.m]) return null;
  const spec = MOVES[mf.m](mf.o);
  spec.hi = [...(meta ? meta.m || [] : []), ...(spec.hiAdd || [])];
  spec.move = mf.m;
  return spec;
}
