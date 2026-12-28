// Pixel drawings of the middle of each bar for the plate calculator: a straight barbell, an EZ curl bar
// (the zig-zag grip) and a hex (trap) bar seen from above, so you can tell at a glance which bar you're loading.
// The sleeves, collars and plates around them are plain HTML (the plates are buttons you tap to take off).
import { pxImg } from './pximg.js';

const STEEL = '#b8b2a6', MID = '#8a847a', DARK = '#4e4a43', KNURL = '#6c665c', GRIP = '#8a7458', GRIP_D = '#5a4a38';

// one pixel-art layer: a set of 1x1 cells in one color
function cells() {
  const pts = new Set();
  return {
    dot(x, y) { pts.add(`${Math.round(x)},${Math.round(y)}`); },
    path() { let d = ''; for (const p of pts) { const [x, y] = p.split(','); d += `M${x} ${y}h1v1h-1z`; } return d; },
  };
}
// a straight line between two points, `t` cells thick (a square brush): good enough for pixel bars
function line(c, x0, y0, x1, y1, t = 1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 || 1;
  for (let k = 0; k <= n; k++) {
    const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n;
    for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) c.dot(Math.floor(x) + a, Math.floor(y) + b);
  }
}
function svg(w, h, layers) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges">${
    layers.map(([fill, c]) => `<path fill="${fill}" d="${c.path()}"/>`).join('')}</svg>`;
}

// A shaft `len` cells long with a knurled grip on each side and a smooth middle
function straight() {
  const W = 48, H = 8;
  const base = cells(), hi = cells(), lo = cells(), kn = cells();
  for (let x = 0; x < W; x++) {
    base.dot(x, 3); base.dot(x, 4);
    hi.dot(x, 3); lo.dot(x, 4);
    const grip = (x >= 4 && x < 20) || (x >= 28 && x < 44);
    if (grip && (x % 2 === 0)) kn.dot(x, 4);
    if (grip && (x % 2 === 1)) kn.dot(x, 3);
  }
  return svg(W, H, [[STEEL, hi], [MID, lo], [KNURL, kn]]);
}

// The EZ bar: straight near the sleeves, then two V bends on each side of a short straight middle
function ez() {
  const W = 48, H = 12;
  const top = cells(), bot = cells();
  const pts = [[0, 5], [8, 5], [12, 2], [16, 8], [20, 5], [28, 5], [32, 8], [36, 2], [40, 5], [48, 5]];
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
    line(top, ax, ay, bx, by, 1);
    line(bot, ax, ay + 1, bx, by + 1, 1);
  }
  const kn = cells();
  for (let x = 9; x < 19; x += 2) kn.dot(x, x < 12 ? 6 - (x - 8) : 2 + (x - 12) * 1.5);
  return svg(W, H, [[MID, bot], [STEEL, top], [KNURL, kn]]);
}

// The hex bar from above: a six-sided frame with the sleeves on the left and right points and a handle inside
// each end that you grab with your arms at your sides
function hex() {
  const W = 44, H = 30;
  const frame = cells(), shade = cells(), grip = cells(), kn = cells();
  const P = [[1, 15], [11, 1], [33, 1], [43, 15], [33, 29], [11, 29]];
  for (let k = 0; k < P.length; k++) {
    const [ax, ay] = P[k], [bx, by] = P[(k + 1) % P.length];
    line(frame, ax, ay - 1, bx, by - 1, 2);
    line(shade, ax, ay + 1, bx, by + 1, 1);
  }
  // the handles: same knurled grip as the dumbbell handle, joined to the frame top and bottom
  for (const gx of [8, 34]) {
    for (let y = 5; y <= 25; y++) { frame.dot(gx, y); frame.dot(gx + 1, y); }
    for (let y = 9; y <= 21; y++) { grip.dot(gx, y); grip.dot(gx + 1, y); if (y % 2) kn.dot(gx + ((y >> 1) % 2), y); }
  }
  return svg(W, H, [[DARK, shade], [STEEL, frame], [GRIP, grip], [GRIP_D, kn]]);
}

const ART = { straight, ez, hex };
const SIZE = { straight: [144, 24], ez: [144, 36], hex: [132, 90] };   // 3 screen px per drawing px
const cache = {};
export function barArt(kind) {
  if (!ART[kind]) return '';
  if (!cache[kind]) cache[kind] = ART[kind]();
  const [w, h] = SIZE[kind];
  return pxImg(cache[kind], { cls: `bar-art ba-${kind}`, w, h, alt: '' });
}
