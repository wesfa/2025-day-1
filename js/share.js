// Share cards: a pixel-art picture of a finished workout or a PR, sized for a phone story (1080 x 1920),
// sent through the iPhone share sheet (Snapchat, Messages, Photos...). Never shows a name.
// Everything is drawn here: an original skyline, a window frame like the app's, the two pixel fonts.
import { iconRows } from './icons.js';
import { win, btn, on, openModal, closeModal, toast } from './ui.js';
import { esc } from './util.js';

const W = 1080, H = 1920, U = 6;            // U = one "pixel" of the art
// font stacks for the canvas (the companion font supplies a serifed I and a footed 1)
const FONT = "'Macros Glyphs', 'DotGothic16'", VT = "'VT323'";
const AMBER = '#ffa53c', LIGHT = '#ffd98e', DIM = '#b5601e', INK = '#0d0a0c', MUTED = '#c9ad86';

function rng(seed) {   // small seeded random so a workout always gets the same skyline
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
const px = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

function sky(g, rand) {
  const bands = ['#120a1c', '#170c1f', '#1d0f21', '#241222', '#2c1521', '#361a20', '#41201e', '#4d271c'];
  const bh = Math.ceil(H / bands.length / U) * U;
  bands.forEach((c, i) => px(g, 0, i * bh, W, bh, c));
  for (let i = 0; i < 46; i++) px(g, Math.floor(rand() * W / U) * U, Math.floor(rand() * 700 / U) * U, U, U, rand() < 0.2 ? LIGHT : '#6b5a7a');
  // moon: a ring, like the app's night sky
  const mx = 840, my = 230, r = 9;
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y); if (d <= r && d > r - 2.2) px(g, mx + x * U, my + y * U, U, U, LIGHT); }
}
function skyline(g, rand) {
  const base = H - 40;
  for (let layer = 0; layer < 2; layer++) {
    const col = layer ? '#0a070b' : '#1a1016';
    let x = -U * 4;
    while (x < W) {
      const bw = (8 + Math.floor(rand() * 14)) * U;
      const bh = (layer ? 50 : 70) * U + Math.floor(rand() * (layer ? 40 : 55)) * U;
      const top = base - bh;
      px(g, x, top, bw, bh + 40, col);
      if (rand() < 0.35) px(g, x + Math.floor(bw / 2 / U) * U - U, top - 8 * U, U * 2, 8 * U, col);   // antenna
      if (layer) for (let wy = top + 3 * U; wy < base - 4 * U; wy += 4 * U) for (let wx = x + 2 * U; wx < x + bw - 2 * U; wx += 3 * U) {
        if (rand() < 0.22) px(g, wx, wy, U, U * 2, rand() < 0.7 ? AMBER : LIGHT);
      }
      x += bw + (rand() < 0.4 ? U * 2 : 0);
    }
  }
  px(g, 0, base, W, H - base, '#050304');
}
function frame(g, title, h) {
  // window like the app's Dusk windows: dark glass, amber line, a title strip
  const x = 60, y = 150, w = W - 120;
  px(g, x, y, w, h, 'rgba(10,7,9,0.93)');
  g.strokeStyle = DIM; g.lineWidth = U; g.strokeRect(x + U / 2, y + U / 2, w - U, h - U);
  px(g, x + U, y + U, w - 2 * U, 72, '#3a2416');
  for (let i = 0; i < 8; i++) px(g, x + w * 0.55 + i * 40, y + U, 20, 72, '#47301d');
  text(g, title, x + 34, y + 54, 44, FONT, AMBER);
  return { x: x + 40, y: y + 120, w: w - 80 };
}
function text(g, s, x, y, size, font, color, align = 'left') {
  g.font = `${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillText(s, x, y);
}
function fit(g, s, max, size, font) {   // shrink a long name until it fits
  for (; size > 20; size -= 2) { g.font = `${size}px ${font}`; if (g.measureText(s).width <= max) return size; }
  return size;
}
function icon(g, name, x, y, scale) {
  const ic = iconRows(name, true); if (!ic) return;
  ic.rows.forEach((row, ry) => { for (let rx = 0; rx < row.length; rx++) { const c = ic.pal[row[rx]]; if (c) px(g, x + rx * scale, y + ry * scale, scale, scale, c); } });
}
function shield(g, color, x, y, s) {   // a small pixel shield in the rank's color
  const hw = (r) => (r < 6 ? 5 : Math.max(0, 5 - (r - 5)));
  for (let r = 0; r < 11; r++) for (let c = 5 - hw(r); c <= 5 + hw(r); c++) {
    const edge = r === 0 || Math.abs(c - 5) === hw(r) || (r < 10 && Math.abs(c - 5) > hw(r + 1));
    px(g, x + c * s, y + r * s, s, s, edge ? '#000000' : color);
  }
}

// data: { title, banner, when, stats: [[label, value]], rows: [{ name, set, rank: {name, color} | null, pr }], foot, seed }
export function drawCard(data) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const rand = rng(data.seed || data.title);
  sky(g, rand); skyline(g, rand);
  text(g, 'MACROS 98', 60, 104, 64, VT, AMBER);
  text(g, data.when || '', W - 60, 104, 40, FONT, MUTED, 'right');
  const rows = (data.rows || []).slice(0, 6);
  const fh = 120 + 130 + (data.big ? 330 : 0) + (data.badge ? 260 : 0) + (data.stats && data.stats.length ? 240 : 0) + rows.length * 124 + (data.foot ? 70 : 0) + 30;
  const f = frame(g, data.banner || 'Workout complete', fh);
  let y = f.y;
  if (data.icon) icon(g, data.icon, f.x, y - 10, 6);
  const tsz = fit(g, data.title, f.w - (data.icon ? 120 : 0), 72, FONT);
  text(g, data.title, f.x + (data.icon ? 120 : 0), y + 64, tsz, FONT, LIGHT);
  y += 130;
  if (data.big) {   // PR card: the set itself, huge
    text(g, data.big, W / 2, y + 190, 230, VT, AMBER, 'center');
    if (data.bigSub) text(g, data.bigSub, W / 2, y + 270, 46, FONT, MUTED, 'center');
    y += 330;
  }
  if (data.badge) {   // the rank, big and centered
    shield(g, data.badge.color, W / 2 - 66, y, 12);
    text(g, data.badge.name, W / 2, y + 200, 64, FONT, data.badge.color, 'center');
    y += 260;
  }
  if (data.stats && data.stats.length) {
    const cw = f.w / data.stats.length;
    data.stats.forEach(([label, value], i) => {
      const cx = f.x + i * cw;
      px(g, cx + 8, y, cw - 16, 190, '#1a1210');
      g.strokeStyle = '#3a2a1e'; g.lineWidth = 4; g.strokeRect(cx + 10, y + 2, cw - 20, 186);
      text(g, label.toUpperCase(), cx + cw / 2, y + 56, 40, FONT, MUTED, 'center');
      text(g, String(value), cx + cw / 2, y + 152, fit(g, String(value), cw - 40, 104, VT), VT, LIGHT, 'center');
    });
    y += 240;
  }
  const slot = rows.some((r) => r.rank) ? 92 : 0;   // every row keeps the shield's slot, so names share one edge
  for (const r of rows) {
    px(g, f.x, y + 104, f.w, 3, '#2a1e16');
    if (r.rank) shield(g, r.rank.color, f.x, y + 20, 6);
    const nx = f.x + slot;
    const setW = (() => { g.font = "64px 'VT323'"; return g.measureText(r.set).width; })();
    const sub = r.rank ? r.rank.name + (r.pr ? '  · NEW PR' : '') : r.pr ? 'NEW PR' : '';
    const nameY = sub ? y + 50 : y + 66;
    text(g, r.name, nx, nameY, fit(g, r.name, f.w - (nx - f.x) - setW - 40, 44, FONT), FONT, '#f3e6d0');
    if (sub) text(g, sub, nx, y + 94, 40, FONT, r.rank ? r.rank.color : AMBER);
    text(g, r.set, f.x + f.w, y + 74, 64, VT, r.pr ? AMBER : LIGHT, 'right');   // centred on the row
    y += 124;
  }
  if (data.foot) text(g, data.foot, W / 2, y + 54, 42, FONT, MUTED, 'center');
  return cv;
}

let shareFile = null, shareUrl = '';
export async function openShare(data) {
  try { await Promise.all([document.fonts.load("72px 'DotGothic16'"), document.fonts.load("72px 'Macros Glyphs'", 'I1'), document.fonts.load("72px 'VT323'")]); } catch { /* draws with fallbacks */ }
  const cv = drawCard(data);
  const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
  if (shareUrl) URL.revokeObjectURL(shareUrl);
  shareUrl = URL.createObjectURL(blob);
  shareFile = new File([blob], `macros-${(data.kind || 'workout')}.png`, { type: 'image/png' });
  const canFiles = !!(navigator.canShare && navigator.canShare({ files: [shareFile] }));
  openModal(() => win('Share', `
    <img class="share-img" src="${shareUrl}" alt="${esc(data.title)} share card" width="270" height="480">
    <div class="btn-row">${canFiles ? btn('Share', 'share-go', { cls: 'primary grow', ico: 'phone' }) : ''}<a class="btn ${canFiles ? '' : 'primary grow'}" href="${shareUrl}" download="${esc(shareFile.name)}">Save image</a></div>
    <p class="muted small">Or press and hold the picture to save it to Photos.</p>`, { ico: 'trophy', cls: 'dialog share-win', close: 'modal-close' }));
}
on({
  'share-go': async () => {
    if (!shareFile) return;
    try { await navigator.share({ files: [shareFile] }); closeModal(); }
    catch (e) { if (e && e.name !== 'AbortError') toast("Couldn't open the share sheet - use Save image", 'warn'); }
  },
});
