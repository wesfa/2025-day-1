// Pixel muscle map (front + back) coloured by how many sets each muscle got, and the
// "body regions worked" hexagon. Both are plain SVG so they stay crisp and pixel-y.
import { BODY_FRONT, BODY_BACK, BODY_W, BODY_H } from './body-grid.js';
import { MUSCLES, REGIONS } from './exlib.js';
import { pxImg } from './pximg.js';

const LETTER = {
  C: 'chest', S: 'delts', R: 'reardelts', T: 'traps', N: 'neck', B: 'biceps', I: 'triceps', F: 'forearms',
  A: 'abs', O: 'obliques', W: 'lats', U: 'upperback', E: 'lowerback', G: 'glutes', Q: 'quads', M: 'hams',
  D: 'adductors', L: 'calves',
};
// sets per week -> heat level
export const HEAT = [
  { min: 0, color: '#5a4a3e', label: 'none' },
  { min: 0.5, color: '#9ad7b5', label: '1-2' },   // cool mint so a light touch reads apart from 3-5
  { min: 3, color: '#ffc14d', label: '3-5' },
  { min: 6, color: '#ff9a3c', label: '6-9' },
  { min: 10, color: '#ff6a3c', label: '10-14' },
  { min: 15, color: '#ff3b6b', label: '15+' },
];
// light skin, outline and seams like an anatomy chart; muscles coloured by heat
const SKIN = '#dccfbe';
const LINE = '#dccfbe';
const SHORTS = '#2e241d';
export const heatOf = (sets) => HEAT.reduce((lvl, h, i) => (sets >= h.min ? i : lvl), 0);


function colorFor(ch, vol, paint) {
  const up = ch.toUpperCase();
  if (up === 'H' || up === 'X') return SKIN;
  if (up === 'P') return SHORTS;
  const m = LETTER[up];
  if (m && paint) return paint(m);
  return m ? HEAT[heatOf(vol[m] || 0)].color : SKIN;
}

// Outline pixels, seam letters (lowercase) and places where two different muscles meet are drawn light.
// The side check looks toward the centre column, so the left and right halves stay mirror images.
const MID = (BODY_W - 1) / 2;
function isLine(at, x, y) {
  const ch = at(x, y);
  if (ch !== ch.toUpperCase()) return true;
  if ([at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].includes('.')) return true;
  const other = (n) => n !== '.' && n.toUpperCase() !== ch && !'HXP'.includes(n.toUpperCase());
  return other(x <= MID ? at(x + 1, y) : at(x - 1, y)) || other(at(x, y + 1));
}

// One body as SVG: runs of same-coloured pixels become one rect
// paint(muscleKey) -> color overrides the set heat (the Ranks screen colors each muscle by its rank)
export function bodySvg(view, vol, scale = 3, paint = null, alt = '') {
  const rows = view === 'back' ? BODY_BACK : BODY_FRONT;
  const at = (x, y) => (y >= 0 && y < BODY_H && x >= 0 && x < BODY_W ? rows[y][x] : '.');
  const colorAt = (x, y) => {
    const up = at(x, y).toUpperCase();
    if (up === 'H' || up === 'X') return SKIN;
    if (up === 'P') return SHORTS;
    return isLine(at, x, y) ? LINE : colorFor(at(x, y), vol, paint);
  };
  let rects = '';
  for (let y = 0; y < BODY_H; y++) {
    let x = 0;
    while (x < BODY_W) {
      if (at(x, y) === '.') { x++; continue; }
      const fill = colorAt(x, y);
      let run = 1;
      while (x + run < BODY_W && at(x + run, y) !== '.' && colorAt(x + run, y) === fill) run++;
      rects += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${fill}"/>`;
      x += run;
    }
  }
  const label = view === 'back' ? 'Back' : 'Front';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BODY_W} ${BODY_H}" width="${BODY_W}" height="${BODY_H}" shape-rendering="crispEdges">${rects}</svg>`;
  return pxImg(svg, { cls: 'body-svg', w: Math.round(BODY_W * scale), h: Math.round(BODY_H * scale), alt: alt || `${label} muscle map` });
}

// Hexagon chart: Back, Chest, Core, Arms, Shoulders, Legs (clockwise from top-left)
export function radarSvg(regions, size = 260) {
  const order = ['Back', 'Chest', 'Core', 'Arms', 'Shoulders', 'Legs'];
  const angles = [-120, -60, 0, 60, 120, 180].map((d) => (d * Math.PI) / 180);
  const VW = size + 70;  // extra width so the side labels fit
  const c = size / 2;
  const cx = VW / 2;
  const R = size * 0.34;
  const max = Math.max(12, ...order.map((k) => regions[k] || 0));
  const pt = (a, r) => `${(cx + Math.cos(a) * r).toFixed(1)},${(c + Math.sin(a) * r).toFixed(1)}`;
  let rings = '';
  for (let i = 1; i <= 5; i++) {
    rings += `<polygon points="${angles.map((a) => pt(a, (R * i) / 5)).join(' ')}" class="rd-ring${i === 5 ? ' out' : ''}"/>`;
  }
  const spokes = angles.map((a) => `<line x1="${cx}" y1="${c}" x2="${pt(a, R).split(',')[0]}" y2="${pt(a, R).split(',')[1]}" class="rd-spoke"/>`).join('');
  const shape = `<polygon points="${order.map((k, i) => pt(angles[i], R * Math.min(1, (regions[k] || 0) / max))).join(' ')}" class="rd-shape"/>`;
  const labels = order.map((k, i) => {
    const [x, y] = pt(angles[i], R + 26).split(',').map(Number);
    return `<text x="${x}" y="${y}" class="rd-label" text-anchor="middle" dominant-baseline="middle">${k}<tspan x="${x}" dy="14" class="rd-val">${Math.round((regions[k] || 0) * 10) / 10} sets</tspan></text>`;
  }).join('');
  return `<svg class="radar-svg" viewBox="0 0 ${VW} ${size}" width="100%" style="max-width:${VW + 20}px" role="img" aria-label="Body regions worked">${rings}${spokes}${shape}${labels}</svg>`;
}

// Tiny body for a calendar square: half resolution, a plain dim silhouette with the worked muscles lit up.
// Cached, since a month of days repeats the same few patterns.
const MINI_BODY = '#7a6a5c';
const miniCache = {};
export function miniBodySvg(view, vol) {
  const rows = view === 'back' ? BODY_BACK : BODY_FRONT;
  const lv = Object.fromEntries(Object.entries(LETTER).map(([ch, m]) => [ch, heatOf(vol[m] || 0)]));
  const key = view + Object.values(lv).join('');
  if (miniCache[key]) return miniCache[key];
  const W = Math.ceil(BODY_W / 2);
  const H = BODY_H / 2;
  const cell = (cx, cy) => {   // the 2x2 block: a muscle wins over skin, the most common muscle wins
    const n = {};
    let any = false;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const x = cx * 2 + dx; const y = cy * 2 + dy;
      const ch = x < BODY_W && y < BODY_H ? rows[y][x].toUpperCase() : '.';
      if (ch === '.') continue;
      any = true;
      if (LETTER[ch]) n[ch] = (n[ch] || 0) + 1;
    }
    if (!any) return null;
    const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
    return top && lv[top[0]] ? HEAT[lv[top[0]]].color : MINI_BODY;
  };
  let rects = '';
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      const fill = cell(x, y);
      if (!fill) { x++; continue; }
      let run = 1;
      while (x + run < W && cell(x + run, y) === fill) run++;
      rects += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${fill}"/>`;
      x += run;
    }
  }
  return (miniCache[key] = pxImg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" shape-rendering="crispEdges">${rects}</svg>`, { cls: 'mini-body' }));
}

export { MUSCLES, REGIONS };
