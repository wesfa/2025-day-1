// Draws one frame of an exercise demo into a 64x48 pixel buffer (no DOM, so tests can render it too).
//
// A demo is a list of key poses. Each pose gives the hips, the torso angle and where the hands and feet go
// (or the limb angles); elbows and knees are solved so every limb keeps its length (two-bone IK), so a
// pose in between two keys never stretches or shrinks the figure. Side view faces right (the lifter lies
// head-left when on their back, head-right when face down); front view faces you.
import { LEN, FL } from './exmoves.js';

export const AW = 64, AH = 48;

const hex = (s) => { const n = parseInt(s.slice(1), 16); return (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | (n >>> 16)) >>> 0; };
export const C = {
  bg: hex('#0c131d'), floor: hex('#18130e'), floorTop: hex('#4a3826'), tick: hex('#2c2218'),
  line: hex('#05080c'), body: hex('#cfd8e3'), bodyFar: hex('#7b8898'), hot: hex('#ffa53c'), hotFar: hex('#b4621a'),
  eye: hex('#0c131d'), steel: hex('#a7b1bc'), plate: hex('#323946'), rim: hex('#6f7987'),
  wood: hex('#6b4a2b'), woodTop: hex('#93673b'), woodDark: hex('#3e2a18'), pad: hex('#3b3150'), padTop: hex('#5a4a78'),
  cable: hex('#c6ced8'), band: hex('#e2566c'), ball: hex('#8e5a2c'), ballHi: hex('#c8904e'),
  mat: hex('#202b42'), wall: hex('#151c27'), wallEdge: hex('#2b3648'), water: hex('#13304a'), waterHi: hex('#2a5a80'),
  bag: hex('#5f6b3a'), bagHi: hex('#86924f'), tire: hex('#1d1d22'), tireHi: hex('#45454f'), hold: hex('#ffa53c'), holdBg: hex('#2a2118'),
  guide: hex('#7fd8ff'), guideDim: hex('#3f86ad'),
};

const rad = (d) => d * Math.PI / 180;
const deg = (r) => r * 180 / Math.PI;
const add = (p, v, s = 1) => [p[0] + v[0] * s, p[1] + v[1] * s];
const lerp = (a, b, u) => a + (b - a) * u;
const lerpP = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
const angLerp = (a, b, u) => a + ((((b - a) % 360) + 540) % 360 - 180) * u;
const dirOf = (d) => [Math.cos(rad(d)), Math.sin(rad(d))];

// ---------------------------------------------------------------- pixel buffer
export class Buf {
  constructor() { this.d = new Uint32Array(AW * AH); }
  px(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < AW && y < AH) this.d[y * AW + x] = c; }
  get(x, y) { x = Math.floor(x); y = Math.floor(y); return (x >= 0 && y >= 0 && x < AW && y < AH) ? this.d[y * AW + x] : 0; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); }
  stamp(x, y, w, c, mask) {
    const x0 = Math.round(x - w / 2), y0 = Math.round(y - w / 2);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      if (w >= 4 && (i === 0 || i === w - 1) && (j === 0 || j === w - 1)) continue;   // round the corners
      if (mask !== undefined && this.get(x0 + i, y0 + j) !== mask) continue;
      this.px(x0 + i, y0 + j, c);
    }
  }
  seg(a, b, w, c, mask) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * 1.5));
    for (let i = 0; i <= n; i++) this.stamp(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n), w, c, mask);
  }
  disk(cx, cy, r, c, mask) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r && (mask === undefined || this.get(x, y) === mask)) this.px(x, y, c);
    }
  }
}

// ---------------------------------------------------------------- solving a pose
// Two-bone IK: root r, target t, bone lengths a and b. Both bend directions are worked out and `mode` picks one:
// 'down'/'up' (lower/higher joint), 'fwd'/'back' (more right/left), 'out'/'in' (away from / toward x = cx).
function ik(r, t, a, b, mode, cx) {
  const dx = t[0] - r[0], dy = t[1] - r[1];
  const d = Math.hypot(dx, dy);
  const dc = Math.min(a + b - 0.01, Math.max(Math.abs(a - b) + 0.01, d));
  const th = Math.atan2(dy, dx);
  const al = Math.acos(Math.max(-1, Math.min(1, (a * a + dc * dc - b * b) / (2 * a * dc))));
  const j1 = [r[0] + a * Math.cos(th + al), r[1] + a * Math.sin(th + al)];
  const j2 = [r[0] + a * Math.cos(th - al), r[1] + a * Math.sin(th - al)];
  let pick;
  if (typeof mode === 'number') pick = mode > 0 ? j1 : j2;
  else {
    const score = (j) => mode === 'down' ? j[1] : mode === 'up' ? -j[1] : mode === 'fwd' ? j[0] : mode === 'back' ? -j[0] : mode === 'out' ? Math.abs(j[0] - cx) : -Math.abs(j[0] - cx);
    const s1 = score(j1), s2 = score(j2);
    pick = Math.abs(s1 - s2) < 0.05 ? (mode === 'down' || mode === 'up' ? (j1[0] < j2[0] ? j1 : j2) : (j1[1] > j2[1] ? j1 : j2)) : (s1 > s2 ? j1 : j2);
  }
  const end = [r[0] + dc * Math.cos(th), r[1] + dc * Math.sin(th)];
  return { j: pick, e: end, miss: d - dc };
}
const angTo = (a, b) => deg(Math.atan2(b[1] - a[1], b[0] - a[0]));

// where a hand/foot target sits on this pose: [x, y] or { at: joint, dx, dy }
function where(tg, J) {
  if (!tg) return null;
  if (Array.isArray(tg)) return tg;
  const base = tg.at === 'chest' ? add(add(J.hip, J.up, LEN.torso * 0.68), J.front, 2.6)
    : tg.at === 'belly' ? add(add(J.hip, J.up, LEN.torso * 0.3), J.front, 2.6)
      : tg.at === 'back' ? add(add(J.hip, J.up, LEN.torso * 0.9), J.front, -2.2)
        : J[tg.at] && Array.isArray(J[tg.at][0]) ? J[tg.at][tg.i || 0] : J[tg.at];
  if (!base) throw new Error(`no joint "${tg.at}" to aim at`);
  return [base[0] + (tg.dx || 0), base[1] + (tg.dy || 0)];
}

export function solve(p, view) {
  const J = { view };
  const t = rad(p.t || 0);
  J.up = [Math.sin(t), -Math.cos(t)];
  J.front = [Math.cos(t), Math.sin(t)];   // side view: the way the chest faces; front view: to the figure's left (your right)
  J.hip = p.h;
  const tl = LEN.torso * (p.tl == null ? 1 : p.tl);
  const sh0 = add(J.hip, J.up, tl);
  J.sh = add(sh0, J.up, p.sg || 0);   // shrug lifts the shoulders, not the head
  J.mid = add(add(J.hip, J.up, tl / 2), J.front, view === 'side' ? (p.c || 0) : 0);
  const hn = rad((p.t || 0) + (p.nk || 0));
  const hd = [Math.sin(hn), -Math.cos(hn)];
  J.hd = hd;
  const hs = view === 'front' ? Math.min(1, (p.tl == null ? 1 : p.tl) * 1.3) : 1;
  J.neck = add(sh0, hd, LEN.neck * hs);
  J.head = add(sh0, hd, (LEN.neck + LEN.head) * hs);
  if (view === 'front') {
    J.shs = [add(J.sh, J.front, 3.5), add(J.sh, J.front, -3.5)];
    J.hips = [add(J.hip, J.front, 2), add(J.hip, J.front, -2)];
  } else {
    J.shs = [J.sh, J.sh];
    J.hips = [J.hip, J.hip];
  }
  const cx = J.hip[0];
  const mirror = (q, i) => (i === 1 && view === 'front' && Array.isArray(q) ? [2 * cx - q[0], q[1]] : q);
  // legs first (hands can point at a knee)
  J.kn = []; J.an = []; J.th = []; J.sn = []; J.toe = []; J.miss = 0;
  for (let i = 0; i < 2; i++) {
    const s = (p.ll && p.ll[i]) || 1;
    const A = LEN.thigh * s, B = LEN.shin * s;
    const root = J.hips[i];
    if (p.lg && p.lg[i]) {
      const m = view === 'front' && i === 1 ? (a) => 180 - a : (a) => a;
      const [a1, a2] = p.lg[i];
      J.kn[i] = add(root, dirOf(m(a1)), A); J.an[i] = add(J.kn[i], dirOf(m(a2)), B);
    } else {
      const tg = mirror(where(p.f[i], J), i);
      const r = ik(root, tg, A, B, p.kb[i], cx);
      J.kn[i] = r.j; J.an[i] = r.e; J.miss = Math.max(J.miss, r.miss);
    }
    J.th[i] = angTo(root, J.kn[i]); J.sn[i] = angTo(J.kn[i], J.an[i]);
    let fa;
    if (p.ft && p.ft[i] != null) fa = p.ft[i];
    else if (J.an[i][1] >= FL - 1.2) fa = view === 'front' ? 90 : 0;
    else fa = J.sn[i] - 90;
    if (view === 'front' && (p.ft == null || p.ft[i] == null)) fa = 90;
    if (view === 'side') {
      const lim = FL + 0.4, ay = J.an[i][1];
      if (ay < lim && ay + Math.sin(rad(fa)) * LEN.foot > lim) {
        const sn = (lim - ay) / LEN.foot, cs = Math.cos(rad(fa)) >= 0 ? 1 : -1;
        fa = deg(Math.atan2(sn, cs * Math.sqrt(1 - sn * sn)));
      }
    }
    J.fa = J.fa || []; J.fa[i] = fa;
    J.toe[i] = view === 'front' ? add(J.an[i], [i === 0 ? 1.5 : -1.5, 0.4]) : add(J.an[i], dirOf(fa), LEN.foot);
  }
  J.knee = J.kn; J.ankle = J.an;
  J.el = []; J.hd2 = []; J.ua = []; J.fa2 = [];
  for (let i = 0; i < 2; i++) {
    const s = (p.al && p.al[i]) || 1;
    const A = LEN.uarm * s, B = LEN.farm * s * ((p.fl && p.fl[i]) || 1);
    const root = J.shs[i];
    if (p.ang && p.ang[i]) {
      const [a1, a2] = p.ang[i];
      const m = view === 'front' && i === 1 ? (a) => 180 - a : (a) => a;
      J.el[i] = add(root, dirOf(m(a1)), A); J.hd2[i] = add(J.el[i], dirOf(m(a2)), B);
    } else {
      const tg = mirror(where(p.a[i], J), i);
      const r = ik(root, tg, A, B, p.eb[i], cx);
      J.el[i] = r.j; J.hd2[i] = r.e; J.miss = Math.max(J.miss, r.miss);
    }
    J.ua[i] = angTo(root, J.el[i]); J.fa2[i] = angTo(J.el[i], J.hd2[i]);
  }
  J.hand = J.hd2;
  J.elbow = J.el;
  return J;
}

// ---------------------------------------------------------------- the timeline
const EASE = {
  io: (u) => u * u * (3 - 2 * u),
  lin: (u) => u,
  out: (u) => 1 - (1 - u) ** 2.2,
  in: (u) => u * u,
};
export function prep(spec) {
  if (spec.ready) return spec;
  spec.solved = spec.keys.map((k) => solve(k, spec.view));
  spec.total = spec.keys.reduce((s, k) => s + (k.d || 0) + (k.w || 0), 0) || 1;
  spec.ready = true;
  return spec;
}
function mixTarget(fa, fb, ja, jb, u) {
  if (fa && fb && !Array.isArray(fa) && !Array.isArray(fb) && fa.at === fb.at && fa.i === fb.i) return { at: fa.at, i: fa.i, dx: lerp(fa.dx || 0, fb.dx || 0, u), dy: lerp(fa.dy || 0, fb.dy || 0, u) };
  return lerpP(where(fa, ja) || fa, where(fb, jb) || fb, u);
}
function mix(A, B, ja, jb, u, view) {
  const near = u < 0.5 ? A : B;
  const p = { h: lerpP(A.h, B.h, u) };
  for (const k of ['t', 'c', 'nk', 'sg', 'tl']) p[k] = lerp(A[k] || (k === 'tl' ? 1 : 0), B[k] || (k === 'tl' ? 1 : 0), u);
  p.eb = near.eb; p.kb = near.kb;
  p.al = [lerp(A.al[0], B.al[0], u), lerp(A.al[1], B.al[1], u)];
  p.ll = [lerp(A.ll[0], B.ll[0], u), lerp(A.ll[1], B.ll[1], u)];
  p.fl = [lerp(A.fl[0], B.fl[0], u), lerp(A.fl[1], B.fl[1], u)];
  p.go = lerpP(A.go, B.go, u);
  p.fl = p.fl || [1, 1];
  p.ft = [0, 1].map((i) => (A.ft[i] == null && B.ft[i] == null ? null : angLerp(A.ft[i] == null ? ja.fa[i] : A.ft[i], B.ft[i] == null ? jb.fa[i] : B.ft[i], u)));
  p.a = [null, null]; p.ang = [null, null]; p.f = [null, null]; p.lg = [null, null];
  const fm = (i) => (view === 'front' && i === 1 ? (a) => 180 - a : (a) => a);
  for (let i = 0; i < 2; i++) {
    if (!A.ang[i] && !B.ang[i]) p.a[i] = mixTarget(A.a[i], B.a[i], ja, jb, u);
    else {
      const m = fm(i);
      const aa = A.ang[i] || [m(ja.ua[i]), m(ja.fa2[i])], bb = B.ang[i] || [m(jb.ua[i]), m(jb.fa2[i])];
      p.ang[i] = [angLerp(aa[0], bb[0], u), angLerp(aa[1], bb[1], u)];
    }
    if (!A.lg[i] && !B.lg[i]) p.f[i] = mixTarget(A.f[i], B.f[i], ja, jb, u);
    else {
      const m = fm(i);
      const aa = A.lg[i] || [m(ja.th[i]), m(ja.sn[i])], bb = B.lg[i] || [m(jb.th[i]), m(jb.sn[i])];
      p.lg[i] = [angLerp(aa[0], bb[0], u), angLerp(aa[1], bb[1], u)];
    }
  }
  p.o = {};
  for (const k of new Set([...Object.keys(A.o), ...Object.keys(B.o)])) {
    const a = A.o[k], b = B.o[k];
    if (a != null && b != null && (k === 'rope' || k === 'waves')) { const bb = b < a ? b + 1 : b; p.o[k] = lerp(a, bb, u) % 1; }
    else if (a && b) p.o[k] = Array.isArray(a) ? a.map((v, j) => lerp(v, b[j], u)) : (u < 0.5 ? a : b);
    else if (u >= 0.5 && b) p.o[k] = b;
    else if (u < 0.5 && a) p.o[k] = a;
  }
  return p;
}
// the pose at time ms into the loop
export function poseAt(spec, ms) {
  prep(spec);
  const K = spec.keys, n = K.length;
  let t = ((ms % spec.total) + spec.total) % spec.total;
  if (n === 1) return { p: K[0], j: spec.solved[0] };
  for (let i = 0; i <= n; i++) {
    const cur = i % n, prev = (i - 1 + n) % n;
    const d = i === 0 ? 0 : (K[cur].d || 0);
    if (t < d) {
      const u = EASE[K[cur].e || 'io'](t / d);
      const p = mix(K[prev], K[cur], spec.solved[prev], spec.solved[cur], u, spec.view);
      return { p, j: solve(p, spec.view) };
    }
    t -= d;
    if (i === n) break;
    const w = K[cur].w || 0;
    if (t < w) return { p: K[cur], j: spec.solved[cur] };
    t -= w;
  }
  return { p: K[0], j: spec.solved[0] };
}

// ---------------------------------------------------------------- muscles
// which part of which limb lights up: [segment, side, from, to] (from/to run root -> end of the segment)
const HI = {
  chest: [['torso', 'front', 0.52, 0.95]], abs: [['torso', 'front', 0.06, 0.55]], obliques: [['torso', 'front', 0.06, 0.5]],
  upperback: [['torso', 'back', 0.55, 1]], lats: [['torso', 'back', 0.3, 0.85]], lowerback: [['torso', 'back', 0, 0.4]],
  traps: [['torso', 'back', 0.82, 1], ['neck', 'full', 0, 1]], neck: [['neck', 'full', 0, 1]],
  delts: [['uarm', 'full', 0, 0.42]], reardelts: [['uarm', 'back', 0, 0.45]],
  biceps: [['uarm', 'front', 0.3, 1]], triceps: [['uarm', 'back', 0.3, 1]], forearms: [['farm', 'full', 0, 0.75]],
  glutes: [['thigh', 'back', 0, 0.42], ['torso', 'back', 0, 0.12]], quads: [['thigh', 'front', 0.05, 1]],
  hams: [['thigh', 'back', 0.32, 1]], adductors: [['thigh', 'full', 0.2, 0.8]], calves: [['shin', 'back', 0, 0.6]],
};

// ---------------------------------------------------------------- drawing
const W = { torsoHip: 4, torsoSh: 5, neck: 2, uarm: 3, farm: 2, thigh: 4, shin: 3, foot: 2 };

function limb(buf, segs, fill, outline) {
  for (const s of segs) buf.seg(s.a, s.b, s.w + 2, outline);
  for (const s of segs) buf.seg(s.a, s.b, s.w, fill);
}
// light up part of a segment, painting only over that segment's own fill
function hiSeg(buf, a, b, w, side, f0, f1, col, mask, frontSign) {
  const d = [b[0] - a[0], b[1] - a[1]], len = Math.hypot(d[0], d[1]) || 1;
  const n = [d[1] / len * frontSign, -d[0] / len * frontSign];
  const hw = side === 'full' ? w + 1 : Math.max(1, Math.ceil(w / 2));
  const off = side === 'full' ? 0 : (w - hw) / 2 + 0.6;
  const sgn = side === 'back' ? -1 : 1;
  const p0 = add(lerpP(a, b, f0), n, off * sgn), p1 = add(lerpP(a, b, f1), n, off * sgn);
  buf.seg(p0, p1, hw, col, mask);
}

function drawFigure(buf, J, spec, gearNear, gearFar) {
  const side = J.view === 'side';
  const hiList = (spec.hi || []).flatMap((m) => HI[m] || []);
  const arm = (i) => [{ a: J.shs[i], b: J.el[i], w: W.uarm, k: 'uarm' }, { a: J.el[i], b: J.hd2[i], w: W.farm, k: 'farm' }];
  const leg = (i) => [{ a: J.hips[i], b: J.kn[i], w: W.thigh, k: 'thigh' }, { a: J.kn[i], b: J.an[i], w: W.shin, k: 'shin' }, { a: J.an[i], b: J.toe[i], w: W.foot, k: 'foot' }];
  const paintHi = (segs, fill, hot, flip) => {
    for (const s of segs) for (const [k, sd, f0, f1] of hiList) if (k === s.k) hiSeg(buf, s.a, s.b, s.w, side ? sd : 'full', f0, f1, hot, fill, flip);
  };
  // torso: hip -> mid -> shoulder, a little wider at the shoulders
  const torso = () => {
    const tw0 = side ? W.torsoHip : 6, tw1 = side ? W.torsoSh : 7;
    const segs = [{ a: J.hip, b: J.mid, w: tw0 }, { a: J.mid, b: J.sh, w: tw1 }];
    const neck = { a: J.sh, b: J.neck, w: W.neck };
    for (const s of [...segs, neck]) buf.seg(s.a, s.b, s.w + 2, C.line);
    buf.disk(J.head[0], J.head[1], LEN.head + 1.1, C.line);
    for (const s of segs) buf.seg(s.a, s.b, s.w, C.body);
    buf.seg(neck.a, neck.b, neck.w, C.body);
    buf.disk(J.head[0], J.head[1], LEN.head, C.body);
    // muscles on the torso: torso runs hip (0) -> shoulder (1); its front normal is J.front
    for (const [k, sd, f0, f1] of hiList) {
      if (k === 'torso') {
        const s2 = side ? sd : 'full';
        const w = side ? 5 : 7;
        const hw = s2 === 'full' ? w + 1 : 3;
        const off = s2 === 'full' ? 0 : (s2 === 'back' ? -1.6 : 1.6);
        const P = (f) => (f <= 0.5 ? lerpP(J.hip, J.mid, f * 2) : lerpP(J.mid, J.sh, (f - 0.5) * 2));
        const steps = 8;
        for (let q = 0; q < steps; q++) {
          const fa = lerp(f0, f1, q / steps), fb = lerp(f0, f1, (q + 1) / steps);
          buf.seg(add(P(fa), J.front, side ? off : 0), add(P(fb), J.front, side ? off : 0), hw, C.hot, C.body);
        }
      }
      if (k === 'neck') buf.seg(J.sh, J.neck, W.neck + 1, C.hot, C.body);
    }
    // eyes, so you can tell which way the head faces
    const hf = [-J.hd[1], J.hd[0]];
    if (side) buf.px(J.head[0] + hf[0] * 1.3 - J.hd[0] * 0.2, J.head[1] + hf[1] * 1.3 - J.hd[1] * 0.2 + (Math.abs(hf[0]) > 0.5 ? -0.4 : 0), C.eye);
    else { buf.px(J.head[0] - 1.2, J.head[1] - 0.2, C.eye); buf.px(J.head[0] + 0.8, J.head[1] - 0.2, C.eye); }
  };
  const drawLimb = (segs, fill, hot, flip) => { limb(buf, segs, fill, C.line); paintHi(segs, fill, hot, flip); };
  if (side) {
    drawLimb(arm(1), C.bodyFar, C.hotFar, 1);
    if (gearFar) gearFar();
    drawLimb(leg(1), C.bodyFar, C.hotFar, 1);
    torso();
    drawLimb(leg(0), C.body, C.hot, 1);
    drawLimb(arm(0), C.body, C.hot, 1);
    if (gearNear) gearNear();
  } else {
    drawLimb(leg(0), C.body, C.hot, 1); drawLimb(leg(1), C.body, C.hot, -1);
    torso();
    drawLimb(arm(0), C.body, C.hot, 1); drawLimb(arm(1), C.body, C.hot, -1);
    if (gearFar) gearFar();
    if (gearNear) gearNear();
  }
}

// ---------------------------------------------------------------- props (behind the lifter)
function outlineRect(buf, x, y, w, h, c, top) {
  buf.rect(x - 1, y - 1, w + 2, h + 2, C.line);
  buf.rect(x, y, w, h, c);
  if (top) buf.rect(x, y, w, 1, top);
}
function board(buf, a, b, w, c, top) {
  buf.seg(a, b, w + 2, C.line); buf.seg(a, b, w, c);
  if (top) buf.seg([a[0], a[1] - (w - 1) / 2], [b[0], b[1] - (w - 1) / 2], 1, top);
}
const PROPS = {
  bench(buf, q) {   // flat bench, top surface at y
    const y = q.y, h = 2;
    for (const x of [q.x0 + 2, q.x1 - 3]) outlineRect(buf, x, y + h, 2, FL + 1 - y - h, C.woodDark);
    outlineRect(buf, q.x0, y, q.x1 - q.x0, h, C.pad, C.padTop);
  },
  board(buf, q) {   // a pad from a to b (incline bench, preacher pad, back pad), with a post to the floor
    if (q.post) outlineRect(buf, q.post[0], q.post[1], 2, FL + 1 - q.post[1], C.woodDark);
    board(buf, q.a, q.b, q.w || 2, C.pad, C.padTop);
  },
  box(buf, q) { outlineRect(buf, q.x, q.y, q.w, FL + 1 - q.y, C.wood, C.woodTop); },
  bar(buf, q) {   // pull-up bar with uprights
    for (const x of [q.x0, q.x1]) outlineRect(buf, x, q.y, 1, AH - q.y, C.rim);
    buf.rect(q.x0, q.y - 1, q.x1 - q.x0 + 1, 3, C.line); buf.rect(q.x0, q.y, q.x1 - q.x0 + 1, 1, C.steel);
  },
  rack(buf, q) {   // a bar resting on a rack at height y (inverted row) or dip handles
    outlineRect(buf, q.x, q.y, 1, FL + 1 - q.y, C.rim);
    buf.rect(q.x0, q.y - 1, q.x1 - q.x0 + 1, 3, C.line); buf.rect(q.x0, q.y, q.x1 - q.x0 + 1, 1, C.steel);
  },
  tower(buf, q) {   // cable tower: an upright with the pulley at (x, y)
    outlineRect(buf, q.x - 1, Math.min(q.y, 6) - 2, 3, FL + 3 - Math.min(q.y, 6), C.plate);
    buf.disk(q.x + 0.5, q.y + 0.5, 1.8, C.line); buf.disk(q.x + 0.5, q.y + 0.5, 1.2, C.steel);
  },
  post(buf, q) { outlineRect(buf, q.x, q.y, 2, FL + 1 - q.y, C.woodDark); },
  wall(buf, q) {
    if (q.side === 'right') { buf.rect(q.x, 0, AW - q.x, FL + 1, C.wall); buf.rect(q.x, 0, 1, FL + 1, C.wallEdge); }
    else { buf.rect(0, 0, q.x + 1, FL + 1, C.wall); buf.rect(q.x, 0, 1, FL + 1, C.wallEdge); }
  },
  mat(buf, q) { buf.rect(q.x0, FL + 1, q.x1 - q.x0, 1, C.mat); },
  ball(buf, q) { buf.disk(q.x, q.y, q.r + 1, C.line); buf.disk(q.x, q.y, q.r, C.pad); buf.disk(q.x - q.r * 0.35, q.y - q.r * 0.35, q.r * 0.35, C.padTop); },
  bosu(buf, q) {
    for (let y = 0; y < 4; y++) { const w = [6, 9, 10, 11][y]; buf.rect(q.x - w / 2 - 1, FL - 2 + y - 1, w + 2, 1, C.line); }
    for (let y = 0; y < 4; y++) { const w = [4, 7, 8, 9][y]; buf.rect(q.x - w / 2, FL - 2 + y, w, 1, y === 0 ? C.padTop : C.pad); }
  },
  hurdle(buf, q) { outlineRect(buf, q.x, q.y, 1, FL + 1 - q.y, C.band); outlineRect(buf, q.x - 3, q.y, 7, 1, C.band); },
  cone(buf, q) { for (let y = 0; y < 4; y++) buf.rect(q.x - y / 2, FL - 3 + y, 1 + y, 1, y % 2 ? C.band : C.hold); },
  water(buf) { buf.rect(0, 24, AW, FL + 1 - 24, C.water); for (let x = 0; x < AW; x += 4) buf.px(x + 1, 24, C.waterHi); },
  bucket(buf, q) { outlineRect(buf, q.x, q.y, 8, FL + 1 - q.y, C.rim, C.steel); },
  rails(buf, q) { for (const x of [q.x - 4, q.x + 4]) { buf.rect(x, 2, 1, FL - 1, C.line); buf.rect(x, 2, 1, FL - 2, C.rim); } },
  chute(buf, q) { buf.rect(q.x0, q.y - 1, q.x1 - q.x0, 3, C.line); buf.rect(q.x0, q.y, q.x1 - q.x0, 1, C.rim); for (const x of [q.x0, q.x1 - 1]) outlineRect(buf, x, q.y, 1, FL + 1 - q.y, C.rim); },
  bag(buf, q) { outlineRect(buf, q.x, q.y, 5, q.h, C.bag, C.bagHi); },
  sled(buf, q) {
    outlineRect(buf, q.x, FL - 2, 12, 3, C.plate, C.rim);
    for (const x of [q.x + 2, q.x + 8]) outlineRect(buf, x, q.y, 1, FL - 2 - q.y, C.steel);
    if (q.pad) outlineRect(buf, q.x - 2, q.y, 3, 7, C.pad, C.padTop);
  },
  tire(buf, q) { outlineRect(buf, q.x, FL - 4, 16, 5, C.tire, C.tireHi); },
  bike(buf, q) {   // stationary bike: seat at (sx, sy), bars at (bx, by), crank at (cx, cy)
    board(buf, [q.cx, q.cy], [q.sx, q.sy + 1], 2, C.plate);
    board(buf, [q.cx, q.cy], [q.bx - 1, q.by + 1], 2, C.plate);
    board(buf, [q.cx - 7, FL], [q.cx + 8, FL], 2, C.plate);
    board(buf, [q.sx - 3, q.sy], [q.sx + 2, q.sy], 2, C.pad, C.padTop);
    buf.disk(q.cx + 0.5, q.cy + 0.5, 2.4, C.line); buf.disk(q.cx + 0.5, q.cy + 0.5, 1.5, C.rim);
    if (q.fan) { buf.disk(q.bx + 5, q.cy - 2, 5.5, C.line); buf.disk(q.bx + 5, q.cy - 2, 4.5, C.plate); buf.disk(q.bx + 5, q.cy - 2, 1.5, C.rim); }
  },
  rower(buf, q) {
    board(buf, [q.x0, FL - 2], [q.x1, FL - 2], 2, C.plate, C.rim);
    outlineRect(buf, q.x1 - 2, FL - 9, 6, 8, C.plate, C.rim);
    board(buf, [q.x1 - 5, FL - 3], [q.x1 - 3, FL - 8], 2, C.rim);
  },
  tread(buf, q) {
    board(buf, [q.x0, FL - 1], [q.x1, FL - 1], 2, C.plate, C.rim);
    board(buf, [q.x1 - 1, FL - 2], [q.x1 + 2, q.y], 2, C.plate);
    board(buf, [q.x1 - 1, q.y], [q.x1 + 4, q.y], 2, C.rim);
  },
  stairs(buf, q) { for (let i = 0; i < 3; i++) outlineRect(buf, q.x + i * 5, FL - 3 - i * 3, 15 - i * 5, 4 + i * 3, C.plate, C.rim); },
  ladder(buf, q) { for (let x = q.x0; x < q.x1; x += 5) buf.rect(x, FL + 1, 1, 1, C.hold); },
  pad(buf, q) { outlineRect(buf, q.x, q.y, q.w, q.h, C.pad, C.padTop); },
};

// ---------------------------------------------------------------- gear (in the hands, drawn over the lifter)
function plateAt(buf, p, r) {
  buf.disk(p[0], p[1], r + 1, C.line); buf.disk(p[0], p[1], r, C.plate);
  buf.disk(p[0], p[1], r - 0.9, C.rim); buf.disk(p[0], p[1], r - 1.8, C.plate);
  buf.px(p[0] - 0.5, p[1] - 0.5, C.steel); buf.px(p[0] + 0.5, p[1] - 0.5, C.steel); buf.px(p[0] - 0.5, p[1] + 0.5, C.steel); buf.px(p[0] + 0.5, p[1] + 0.5, C.steel);
}
function dumbbell(buf, p, vert) {
  const [x, y] = [Math.round(p[0] - 0.5), Math.round(p[1] - 0.5)];
  if (vert) { buf.rect(x - 2, y - 3, 5, 8, C.line); buf.rect(x - 1, y - 2, 3, 2, C.plate); buf.rect(x - 1, y + 2, 3, 2, C.plate); buf.rect(x, y, 1, 2, C.steel); buf.rect(x - 1, y - 2, 3, 1, C.rim); }
  else { buf.rect(x - 3, y - 2, 8, 5, C.line); buf.rect(x - 2, y - 1, 2, 3, C.plate); buf.rect(x + 2, y - 1, 2, 3, C.plate); buf.rect(x, y, 2, 1, C.steel); buf.rect(x - 2, y - 1, 2, 1, C.rim); buf.rect(x + 2, y - 1, 2, 1, C.rim); }
}
function kettlebell(buf, p, dir) {
  const c = add(p, dir, 3);
  buf.disk(c[0], c[1], 3.4, C.line); buf.disk(c[0], c[1], 2.4, C.plate); buf.px(c[0] - 1, c[1] - 1, C.rim);
  buf.seg(p, add(p, dir, 1), 3, C.line); buf.seg(p, add(p, dir, 1), 1, C.rim);
}
function ballAt(buf, p, r = 2.6) { buf.disk(p[0], p[1], r + 1, C.line); buf.disk(p[0], p[1], r, C.ball); buf.disk(p[0] - r * 0.3, p[1] - r * 0.3, r * 0.4, C.ballHi); }
function cableLine(buf, a, b, c) { buf.seg(a, b, 1, c); }

function gearFns(buf, J, p, spec) {
  const gs = [].concat(spec.gear || []).filter(Boolean);
  const near = [], far = [], back = [];
  const go = p.go || [0, 0];
  for (const g of gs) {
    const at = g.at || 'hands';
    const handsMid = lerpP(J.hd2[0], J.hd2[1], 0.5);
    const pos = (i) => add(at === 'hands' ? (g.one ? J.hd2[0] : (J.view === 'front' ? J.hd2[i] : handsMid)) : at === 'near' ? J.hd2[0]
      : at === 'elbow' ? J.el[0] : at === 'hip' ? add(J.hip, J.front, 1.5) : at === 'head' ? J.head : at === 'feet' ? lerpP(J.an[0], J.an[1], 0.5)
        : at === 'ankle' ? add(J.an[i], [1.2, -1.6]) : at === 'knee' ? add(J.kn[0], [0, -2.5]) : at === 'face' ? add(J.head, [-J.hd[1], J.hd[0]], 2.6) : at === 'back' ? add(add(J.hip, J.up, 10), J.front, -3) : at === 'chest' ? add(add(J.hip, J.up, 8), J.front, 4) : handsMid, go);
    const fdir = (i) => { const d = [J.hd2[i][0] - J.el[i][0], J.hd2[i][1] - J.el[i][1]]; const l = Math.hypot(d[0], d[1]) || 1; return [d[0] / l, d[1] / l]; };
    switch (g.k) {
      case 'bb': case 'ez': case 'hex': case 'plate': {
        const r = g.r || (g.k === 'ez' ? 3.5 : g.k === 'plate' ? 3.5 : 4.5);
        if (J.view === 'front') {
          near.push(() => {
            const a = J.hd2[0], b = J.hd2[1];
            if (g.k === 'plate' && !g.bar) { plateAt(buf, add(lerpP(a, b, 0.5), go), r); return; }
            const d = [a[0] - b[0], a[1] - b[1]], l = Math.hypot(d[0], d[1]) || 1, u = [d[0] / l, d[1] / l];
            const e1 = add(a, u, 6), e2 = add(b, u, -6);
            buf.seg(e1, e2, 3, C.line); buf.seg(e1, e2, 1, C.steel);
            for (const e of [add(a, u, 4), add(b, u, -4)]) { buf.seg(add(e, [-u[1], u[0]], -r), add(e, [-u[1], u[0]], r), 4, C.line); buf.seg(add(e, [-u[1], u[0]], -r + 1), add(e, [-u[1], u[0]], r - 1), 2, C.plate); }
          });
        } else if (g.one) near.push(() => plateAt(buf, pos(0), r));
        else near.push(() => plateAt(buf, pos(0), r));
        break;
      }
      case 'lm': near.push(() => {
        const h = pos(0), pv = g.anchor || [60, FL];
        const d = [h[0] - pv[0], h[1] - pv[1]], l = Math.hypot(d[0], d[1]) || 1;
        const end = add(h, [d[0] / l, d[1] / l], 3);
        buf.seg(pv, end, 3, C.line); buf.seg(pv, end, 1, C.steel);
        plateAt(buf, add(end, [d[0] / l, d[1] / l], 2), 3.5);
      }); break;
      case 'db': {
        const vert = !!g.vert;
        if (g.one) near.push(() => dumbbell(buf, add(J.hd2[0], go), vert));
        else if (J.view === 'front') near.push(() => { dumbbell(buf, add(J.hd2[0], go), vert); dumbbell(buf, add(J.hd2[1], [-go[0], go[1]]), vert); });
        else { far.push(() => dumbbell(buf, add(J.hd2[1], go), vert)); near.push(() => dumbbell(buf, add(J.hd2[0], go), vert)); }
        break;
      }
      case 'kb': {
        const dir = (i) => (g.dir === 'arm' ? fdir(i) : [0, 1]);
        if (g.one || g.two) near.push(() => kettlebell(buf, add(g.two ? handsMid : J.hd2[0], go), dir(0)));
        else if (J.view === 'front') near.push(() => { kettlebell(buf, J.hd2[0], dir(0)); kettlebell(buf, J.hd2[1], dir(1)); });
        else { far.push(() => kettlebell(buf, J.hd2[1], dir(1))); near.push(() => kettlebell(buf, J.hd2[0], dir(0))); }
        break;
      }
      case 'mb': near.push(() => ballAt(buf, pos(0), g.r || 2.8)); break;
      case 'bag': near.push(() => { const q = pos(0); outlineRect(buf, Math.round(q[0] - 4), Math.round(q[1] - 2.5), 8, 5, C.bag, C.bagHi); }); break;
      case 'pack': near.push(() => { const q = add(add(J.hip, J.up, 8), J.front, -3.5); outlineRect(buf, Math.round(q[0] - 2), Math.round(q[1] - 3), 4, 6, C.bag, C.bagHi); }); break;
      case 'handle': near.push(() => { const q = pos(0); buf.rect(Math.round(q[0] - 2), Math.round(q[1] - 1.5), 4, 3, C.line); buf.rect(Math.round(q[0] - 1), Math.round(q[1] - 0.5), 2, 1, C.steel); }); break;
      case 'wheel': near.push(() => { const q = pos(0); buf.disk(q[0], q[1] + 0.5, 3.2, C.line); buf.disk(q[0], q[1] + 0.5, 2.3, C.plate); buf.disk(q[0], q[1] + 0.5, 0.8, C.steel); }); break;
      case 'racket': near.push(() => { const d = fdir(0), q = add(J.hd2[0], d, 5); buf.seg(J.hd2[0], q, 1, C.steel); buf.disk(q[0] + d[0] * 2, q[1] + d[1] * 2, 2.6, C.line); buf.disk(q[0] + d[0] * 2, q[1] + d[1] * 2, 1.7, C.ballHi); }); break;
      case 'cable': case 'band': {
        const col = g.k === 'band' ? C.band : C.cable;
        const from = (i) => (g.from === 'ankle' ? J.an[i] : g.from === 'head' ? J.head : g.from === 'knee' ? J.kn[i] : g.from === 'hip' ? J.hip : g.from === 'feet' ? J.an[i] : J.hd2[i]);
        const to = (i) => (g.to === 'feet' ? J.toe[i] : g.to === 'knee' ? J.kn[i] : g.to === 'back' ? add(add(J.hip, J.up, 9), J.front, -2.5) : Array.isArray(g.anchor[0]) ? g.anchor[i] : g.anchor);
        const draw = (i) => { cableLine(buf, from(i), to(i), col); if (g.k === 'cable' && !g.from) { const q = J.hd2[i]; buf.rect(Math.round(q[0] - 1), Math.round(q[1] - 1), 2, 2, C.steel); } };
        if (g.one) near.push(() => draw(0));
        else if (J.view === 'front') near.push(() => { draw(0); draw(1); });
        else if (g.under) back.push(() => draw(0));
        else { far.push(() => draw(1)); near.push(() => draw(0)); }
        break;
      }
      case 'loop': near.push(() => { const k = g.between || 'ankle'; const a = J[k === 'hand' ? 'hd2' : k === 'knee' ? 'kn' : 'an']; cableLine(buf, a[0], a[1], C.band); }); break;
      case 'platform': near.push(() => { const q = J.toe[0], d = dirOf((J.sn[0] || 0) - 90); board(buf, add(q, d, -5), add(q, d, 5), 2, C.rim); }); break;
      case 'strap': { const d = (i) => cableLine(buf, g.from === 'hip' ? J.hip : J.hd2[i], Array.isArray(g.anchor[0]) ? g.anchor[i] : g.anchor, C.rim); if (J.view === 'front' || g.one) near.push(() => { d(0); if (!g.one) d(1); }); else { far.push(() => d(1)); near.push(() => d(0)); } break; }
      case 'chain': near.push(() => { const h = J.head; const w = [h[0] + 1 + go[0], h[1] + 9 + go[1]]; cableLine(buf, h, w, C.rim); plateAt(buf, w, 3); }); break;
      case 'roller': near.push(() => { const q = pos(0); buf.disk(q[0], q[1], 3.2, C.line); buf.disk(q[0], q[1], 2.3, C.pad); }); break;
      case 'gripper': near.push(() => { const q = J.hd2[0], s = 1 + go[0]; buf.seg([q[0], q[1] - 1], [q[0] + 3, q[1] - 3 - s], 1, C.steel); buf.seg([q[0], q[1] + 1], [q[0] + 3, q[1] + 3 + s], 1, C.steel); }); break;
      default: break;
    }
  }
  return {
    back: () => back.forEach((f) => f()),
    near: near.length ? () => near.forEach((f) => f()) : null,
    far: far.length ? () => far.forEach((f) => f()) : null,
  };
}

// things that move on their own (a thrown ball, a jump rope, battle ropes, a sled...)
function drawObjects(buf, J, p) {
  const o = p.o || {};
  if (o.ball) ballAt(buf, o.ball, o.ball[2] || 2.8);
  if (o.plate) plateAt(buf, o.plate, 3.5);
  if (o.roller) { buf.disk(o.roller[0], o.roller[1], 3.2, C.line); buf.disk(o.roller[0], o.roller[1], 2.3, C.pad); }
  if (o.tire) {   // a tire tipping over: [pivotX, angle]
    const [px, a] = o.tire, d = dirOf(a), n = [d[1], -d[0]];
    const p0 = [px, FL], p1 = add(p0, d, -16);
    buf.seg(add(p0, n, 2), add(p1, n, 2), 6, C.line); buf.seg(add(p0, n, 2), add(p1, n, 2), 4, C.tire); buf.seg(add(p0, n, 3.5), add(p1, n, 3.5), 1, C.tireHi);
  }
  if (o.bag) { const q = o.bag; outlineRect(buf, Math.round(q[0] - 4), Math.round(q[1] - 2.5), 8, 5, C.bag, C.bagHi); }
  if (o.rope != null) {   // jump rope, seen from the side: a loop that sweeps over the head, in front, under the feet, behind
    const ph = o.rope * 2 * Math.PI, m = lerpP(J.hd2[0], J.hd2[1], 0.5);
    const top = J.head[1] - 5, bot = FL + 1, cy = (top + bot) / 2, ry = (bot - top) / 2;
    const P = [m[0] - Math.sin(ph) * 9, cy + Math.cos(ph) * ry];
    const d = [P[0] - m[0], P[1] - m[1]], L = Math.hypot(d[0], d[1]) || 1, n = [-d[1] / L, d[0] / L];
    for (const sd of [-1.6, 1.6]) {
      const c = [(m[0] + P[0]) / 2 + n[0] * sd, (m[1] + P[1]) / 2 + n[1] * sd];
      let q0 = m;
      for (let i = 1; i <= 10; i++) {
        const u = i / 10, q = [(1 - u) ** 2 * m[0] + 2 * (1 - u) * u * c[0] + u * u * P[0], (1 - u) ** 2 * m[1] + 2 * (1 - u) * u * c[1] + u * u * P[1]];
        buf.seg(q0, q, 1, C.band); q0 = q;
      }
    }
  }
  if (o.waves != null) {   // battle ropes from each hand to an anchor on the right
    for (let i = 0; i < 2; i++) {
      const a = J.hd2[i], b = [61, FL - 1];
      for (let s = 0; s <= 24; s++) {
        const u = s / 24, q = lerpP(a, b, u);
        q[1] += Math.sin((u * 3 - o.waves - i * 0.5) * 2 * Math.PI) * 2.2 * (1 - u);
        buf.px(q[0], q[1], i ? C.rim : C.cable);
      }
    }
  }
  if (o.hang != null) { const m = lerpP(J.hd2[0], J.hd2[1], 0.5); cableLine(buf, m, [m[0], o.hang], C.rim); plateAt(buf, [m[0], o.hang + 3], 3); }
  if (o.knee) { const q = J.kn[0]; outlineRect(buf, Math.round(q[0] - 2), Math.round(q[1] + 2), 5, 2, C.pad, C.padTop); }
}

// ---------------------------------------------------------------- one frame
export function drawFrame(buf, spec, ms, bare = false) {
  prep(spec);
  const { p, j } = poseAt(spec, ms);
  buf.d.fill(C.bg);
  // floor, with marks that slide by when you're walking/running in place
  if (!spec.nofloor) {
    buf.rect(0, FL + 1, AW, AH - FL - 1, C.floor);
    buf.rect(0, FL + 1, AW, 1, C.floorTop);
  }
  if (spec.scroll) { const off = Math.floor((ms / 1000) * spec.scroll) % 8; for (let x = -off; x < AW; x += 8) buf.rect(x, FL + 3, 3, 1, C.tick); }
  for (const q of spec.props || []) if (PROPS[q.k]) PROPS[q.k](buf, q);
  if (spec.rails) PROPS.rails(buf, { x: Math.round(lerp(spec.solved[0].hd2[0][0], spec.solved[0].hd2[1][0], 0.5)) });
  const g = gearFns(buf, j, p, spec);
  g.back();
  drawFigure(buf, j, spec, g.near, g.far);
  drawObjects(buf, j, p);
  for (const q of spec.front || []) if (PROPS[q.k]) PROPS[q.k](buf, q);
  if (spec.hold) {   // a timer bar for holds
    const u = (((ms % spec.total) + spec.total) % spec.total) / spec.total;
    buf.rect(AW - 15, 2, 13, 3, C.line); buf.rect(AW - 14, 3, 11, 1, C.holdBg); buf.rect(AW - 14, 3, Math.max(1, Math.round(11 * u)), 1, C.hold);
  }
  const labels = drawAngles(buf, j, spec, !bare);
  if (bare) return j;   // no numbers, no mirror: what the label placement looks at
  if (spec.flip) for (let y = 0; y < AH; y++) buf.d.subarray(y * AW, y * AW + AW).reverse();
  for (const l of labels) drawText(buf, spec.flip ? AW - l.x - textW(l.txt) : l.x, l.y, l.txt);   // after the mirror, so digits read the right way
  return j;
}

// ---------------------------------------------------------------- angle callouts
// spec.angles: [{ deg, v, p, ref } or { deg, prop, ref }]. The angle is measured at joint v, from the reference to the
// line toward joint p: ref 'floor' (a dashed level line), 'up' or 'down' (a dashed plumb line), or another joint (the
// angle between two body parts, e.g. thigh and shin at the knee). { prop: i } measures a bench pad (a board prop) from
// its lower end. A callout only shows while the drawn angle is within `tol` degrees of `deg`, so "90°" appears exactly
// when the knee gets there.
const DIG = {
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '011', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '001', '010', '010'], 8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'], '°': ['010', '101', '010'],
};
export const textW = (txt) => [...txt].reduce((w, ch) => w + (DIG[ch] ? DIG[ch][0].length + 1 : 0), -1);
function drawText(buf, x, y, txt) {
  const on = [];
  let cx = x;
  for (const ch of txt) {
    const g = DIG[ch]; if (!g) continue;
    g.forEach((row, j) => [...row].forEach((c, i) => { if (c === '1') on.push([cx + i, y + j]); }));
    cx += g[0].length + 1;
  }
  for (const [px, py] of on) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) buf.px(px + dx, py + dy, C.line);
  for (const [px, py] of on) buf.px(px, py, C.guide);
}
function jointAt(J, n) {
  const m = /^(hip|sh|kn|an|el|hd|head)(\d?)$/.exec(n);
  if (!m) throw new Error(`no joint "${n}" for an angle`);
  const i = m[2] === '' ? -1 : +m[2];
  switch (m[1]) {
    case 'hip': return i < 0 ? J.hip : J.hips[i];
    case 'sh': return i < 0 ? J.sh : J.shs[i];
    case 'head': return J.head;
    default: return { kn: J.kn, an: J.an, el: J.el, hd: J.hd2 }[m[1]][Math.max(0, i)];
  }
}
const unit = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
export function angleGeom(J, spec, a) {
  let V, P;
  if (a.prop != null) { const q = spec.props[a.prop]; [V, P] = q.a[1] >= q.b[1] ? [q.a, q.b] : [q.b, q.a]; }
  else { V = jointAt(J, a.v); P = jointAt(J, a.p); }
  const u2 = unit([P[0] - V[0], P[1] - V[1]]);
  let u1, dashed = true;
  if (!a.ref || a.ref === 'floor') u1 = [u2[0] >= 0 ? 1 : -1, 0];
  else if (a.ref === 'up') u1 = [0, -1];
  else if (a.ref === 'down') u1 = [0, 1];
  else { const R = jointAt(J, a.ref); u1 = unit([R[0] - V[0], R[1] - V[1]]); dashed = false; }
  const deg = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) * 180 / Math.PI;
  return { V, u1, u2, deg, dashed };
}
const PLAIN = new Set([C.bg, C.floor, C.floorTop, C.tick, C.wall, C.wallEdge]);   // what a number may sit on
// Where the number goes, as an offset from the angle's corner: the spot nearest the middle of the arc that stays clear
// of the body and gear on every frame the callout shows, worked out once per callout and kept.
function shownGeom(J, spec, a) {
  const g = angleGeom(J, spec, a);
  if (Math.abs(g.deg - a.deg) > (a.tol ?? 6)) return null;
  if (a.front && J.an[a.leg][0] < J.an[1 - a.leg][0]) return null;   // only the leg that's stepped forward
  return g;
}
function labelOffset(spec, i) {
  const off = spec.labOff || (spec.labOff = []);
  if (off[i]) return off[i];
  const a = spec.angles[i], r = a.r || 5, w = textW(`${a.deg}°`);
  const shown = [];
  for (let t = 0; t < spec.total; t += 80) {
    const g = shownGeom(poseAt(spec, t).j, spec, a);
    if (g) shown.push({ t, g, d: Math.abs(g.deg - a.deg) });
  }
  if (!shown.length) shown.push({ t: 0, g: angleGeom(poseAt(spec, 0).j, spec, a), d: 0 });
  const { V, u1, u2 } = shown.reduce((m, f) => (f.d < m.d ? f : m)).g;
  const mid = Math.atan2(u1[1] + u2[1], u1[0] + u2[0]);
  const want = [V[0] + Math.cos(mid) * (r + 5), V[1] + Math.sin(mid) * (r + 5)];
  const vx = Math.round(V[0]), vy = Math.round(V[1]);
  const cands = new Map();
  for (let ang = 0; ang < 360; ang += 10) for (let rad = r + 3; rad <= r + 16; rad++) {
    const cx = V[0] + Math.cos(ang * Math.PI / 180) * rad, cy = V[1] + Math.sin(ang * Math.PI / 180) * rad;
    const dx = Math.round(cx - w / 2) - vx, dy = Math.round(cy - 2.5) - vy, key = `${dx},${dy}`;
    const dist = Math.hypot(cx - want[0], cy - want[1]);
    if (!cands.has(key) || cands.get(key).dist > dist) cands.set(key, { dx, dy, dist, ink: 0, out: false });
  }
  const scratch = new Buf();
  for (const f of shown) {
    drawFrame(scratch, spec, f.t, true);
    const ox = Math.round(f.g.V[0]), oy = Math.round(f.g.V[1]);
    for (const c of cands.values()) {
      const x = ox + c.dx, y = oy + c.dy;
      if (x < 1 || y < 1 || x + w > AW - 1 || y + 5 > AH - 2) { c.out = true; continue; }
      for (let yy = y - 1; yy <= y + 5; yy++) for (let xx = x - 1; xx <= x + w; xx++) if (!PLAIN.has(scratch.get(xx, yy))) c.ink++;
    }
  }
  let pick = null;
  for (const c of cands.values()) {
    if (c.out) continue;
    c.score = (c.ink / shown.length) * 8 + c.dist;
    if (!pick || c.score < pick.score) pick = c;
  }
  return (off[i] = pick ? [pick.dx, pick.dy] : [Math.round(want[0] - w / 2) - vx, Math.round(want[1] - 2.5) - vy]);
}
function drawAngles(buf, J, spec, labelsToo = false) {
  const labels = [];
  for (const [i, a] of (spec.angles || []).entries()) {
    const g = shownGeom(J, spec, a);
    if (!g) continue;
    const { V, u1, u2 } = g, r = a.r || 5;
    if (g.dashed) for (let s = 1; s <= (a.len || 13); s++) if (s % 3) buf.px(V[0] + u1[0] * s, V[1] + u1[1] * s, C.guideDim);
    const a1 = Math.atan2(u1[1], u1[0]);
    let d = Math.atan2(u2[1], u2[0]) - a1;
    d = ((d + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const n = Math.ceil(Math.abs(d) * r * 1.6) + 1;
    for (let k = 0; k <= n; k++) { const t = a1 + (d * k) / n; buf.px(V[0] + Math.cos(t) * r, V[1] + Math.sin(t) * r, C.guide); }
    if (!labelsToo) continue;
    const txt = `${a.deg}°`, w = textW(txt);
    const o = labelOffset(spec, i), x = a.lab ? a.lab[0] : Math.round(V[0]) + o[0], y = a.lab ? a.lab[1] : Math.round(V[1]) + o[1];
    labels.push({ txt, x: Math.max(1, Math.min(AW - 1 - w, x)), y: Math.max(1, Math.min(AH - 6, y)) });
  }
  return labels;
}
