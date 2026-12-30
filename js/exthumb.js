// Little still pictures of each exercise for the picker rows: one frame of its demo (the poses in exmoves.js,
// drawn by exdraw.js) at the far end of the rep, angle marks left off. A picture is drawn only when its row
// scrolls into view (about 0.3 ms each) and kept for the rest of the visit, so lists of 550 rows stay quick.
import { getEx } from './store.js';
import { EX_META } from './exlib.js';
import { AW, AH, Buf, drawFrame, prep } from './exdraw.js';
import { buildMove } from './exmoves.js';
import { icon } from './icons.js';
import { esc } from './util.js';

const stills = new Map();   // id -> 64 x 48 canvas, or null when the exercise has no demo
const buf = new Buf();
let img = null, view = null;

function still(id) {
  if (stills.has(id)) return stills.get(id);
  let out = null;
  try {
    const ex = getEx(id);
    const spec = ex && buildMove(ex, EX_META[id], null);
    if (spec) {
      prep(spec);
      const K = spec.keys;
      const ms = K.length > 1 ? (K[0].w || 0) + (K[1].d || 0) + (K[1].w || 0) / 2 : 0;
      drawFrame(buf, { ...spec, angles: null }, ms);
      out = document.createElement('canvas'); out.width = AW; out.height = AH;
      const g = out.getContext('2d');
      if (!img) { img = g.createImageData(AW, AH); view = new Uint32Array(img.data.buffer); }
      view.set(buf.d);
      g.putImageData(img, 0, 0);
    }
  } catch (e) { out = null; }
  stills.set(id, out);
  return out;
}

// the row's picture box (inner: anything shown on top of it, like a pick number); painted once it's on screen
export function thumbHtml(id, inner = '') {
  watch();
  return `<span class="xt"><canvas class="xt-cv" width="${AW}" height="${AH}" data-id="${esc(id)}" aria-hidden="true"></canvas>${inner}</span>`;
}

function paint(cv) {
  cv.dataset.p = '1';
  const s = still(cv.dataset.id);
  if (!s) { const ph = document.createElement('span'); ph.className = 'xt-none'; ph.innerHTML = icon('dumbbell', 28); cv.replaceWith(ph); return; }
  const k = Math.min(4, Math.max(1, Math.round(window.devicePixelRatio || 1)));
  if (cv.width !== AW * k) { cv.width = AW * k; cv.height = AH * k; }
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(s, 0, 0, cv.width, cv.height);
}

// Paint the pictures that are on screen (and a screen's worth below), and watch the rest
let io = null;
export function paintThumbs(root) {
  if (!root) return;
  const todo = root.querySelectorAll('canvas.xt-cv:not([data-p])');
  if (!todo.length) return;
  if (typeof IntersectionObserver === 'undefined') { todo.forEach(paint); return; }
  if (!io) {
    io = new IntersectionObserver((ents) => {
      for (const e of ents) if (e.isIntersecting) { io.unobserve(e.target); if (!e.target.dataset.p) paint(e.target); }
    }, { rootMargin: '400px 0px' });
  }
  todo.forEach((cv) => io.observe(cv));
}

// Any redraw of the windows (typing in search, a filter, a pick) swaps in fresh rows: paint them on the next frame
let watching = false, queued = false;
function watch() {
  if (watching || typeof MutationObserver === 'undefined') return;
  const root = document.getElementById('modals');
  if (!root) return;
  watching = true;
  const run = () => { queued = false; paintThumbs(root); };
  new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(run); } }).observe(root, { childList: true, subtree: true });
  queued = true; requestAnimationFrame(run);
}

