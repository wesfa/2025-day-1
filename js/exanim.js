// The little looping demo at the top of an exercise's info window: an original pixel figure doing the
// movement (drawn by exdraw.js from the key poses in exmoves.js), with the worked muscles lit up.
//
// It only runs while that window is the one on top, and only wakes about 12 times a second (the art
// moves in choppy 80 ms steps on purpose). Tap the picture to pause or play. With Reduce Motion on it
// starts paused on the first pose.
import { getEx } from './store.js';
import { EX_META } from './exlib.js';
import { AW, AH, Buf, drawFrame } from './exdraw.js';
import { buildMove, angleLines } from './exmoves.js';
import { on } from './ui.js';
import { icon } from './icons.js';
import { esc } from './util.js';

const STEP = 80;     // ms per drawn frame
const SCALE = 5;     // art pixels -> CSS pixels (64x48 -> 320x240)
const specs = new Map();
const reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

// the movement for one exercise, or null when nothing fits (some custom exercises)
function specFor(id, code) {
  const k = `${id}|${code || ''}`;
  if (!specs.has(k)) {
    let s = null;
    try { const ex = getEx(id); s = ex ? buildMove(ex, EX_META[id], code || null) : null; } catch (e) { s = null; }
    specs.set(k, s);
  }
  return specs.get(k);
}
export const hasDemo = (id, code) => !!specFor(id, code);

// state of the one demo on screen
let curId = null;
let playing = true;
let playT = 0;        // animation time banked while paused
let since = 0;        // when it last started playing
let timer = 0;
let painted = { node: null, f: -1 };
const now = () => performance.now();
const clock = () => (playing ? playT + now() - since : playT);

const backing = () => SCALE * Math.min(3, Math.max(1, Math.round(window.devicePixelRatio || 1)));

export function exAnimHtml(id, code) {
  const ex = getEx(id);
  if (!ex || !specFor(id, code)) return '';
  watch();
  const k = backing();
  const fresh = id !== curId;
  const on_ = fresh ? !reduce() : playing;
  return `${box(id, code, ex, k, on_)}${angleNote(specFor(id, code))}`;
}

// the line under the demo that says what each angle is measured from
function angleNote(spec) {
  const lines = angleLines(spec);
  return lines.length ? `<div class="ex-angle">${lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>` : '';
}

function box(id, code, ex, k, on_) {
  return `<div class="ex-anim sunken" data-act="exanim-toggle">
    <canvas class="ex-anim-cv" width="${AW * k}" height="${AH * k}" data-id="${esc(id)}" data-code="${esc(code || '')}" role="img" aria-label="Demo: ${esc(ex.name)}"></canvas>
    <button type="button" class="ex-anim-btn" data-act="exanim-toggle" aria-label="${on_ ? 'Pause demo' : 'Play demo'}">${icon(on_ ? 'pause' : 'play', 16)}</button>
  </div>`;
}

// the canvas of the window on top (a window opened over this one hides it, so the demo rests)
function live() {
  const top = document.querySelector('#modals > .modal-wrap:last-child');
  return top ? top.querySelector('.ex-anim-cv') : null;
}

// offscreen 64x48 canvas the frame is drawn into, then scaled up without smoothing
let src = null, sctx = null, img = null, view = null;
const buf = new Buf();
function paint(cv) {
  const spec = specFor(cv.dataset.id, cv.dataset.code);
  if (!spec) return;
  const f = Math.floor(clock() / STEP);
  if (painted.node === cv && painted.f === f) return;
  painted = { node: cv, f };
  drawFrame(buf, spec, f * STEP);
  if (!src) {
    src = document.createElement('canvas'); src.width = AW; src.height = AH;
    sctx = src.getContext('2d');
    img = sctx.createImageData(AW, AH);
    view = new Uint32Array(img.data.buffer);
  }
  view.set(buf.d);
  sctx.putImageData(img, 0, 0);
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(src, 0, 0, cv.width, cv.height);
}

function tick() {
  timer = 0;
  const cv = live();
  if (!cv) { painted = { node: null, f: -1 }; return; }
  if (cv.dataset.id !== curId) {   // a new exercise starts from the top
    curId = cv.dataset.id; playT = 0; since = now(); playing = !reduce();
  }
  if (document.hidden) return;     // picks up again on visibilitychange
  paint(cv);
  if (playing) timer = setTimeout(tick, STEP - (clock() % STEP) + 2);
}
function kick() { clearTimeout(timer); tick(); }

// Redraw the moment the window is rebuilt (drawModals swaps in a blank canvas), before it's painted
let watching = false;
function watch() {
  if (watching) return;
  const root = document.getElementById('modals');
  if (!root || typeof MutationObserver === 'undefined') return;
  watching = true;
  new MutationObserver(() => kick()).observe(root, { childList: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
}

function setPlaying(v) {
  if (v === playing) return;
  if (v) { since = now(); playing = true; } else { playT = clock(); playing = false; }
  const btn = document.querySelector('#modals > .modal-wrap:last-child .ex-anim-btn');
  if (btn) { btn.innerHTML = icon(v ? 'pause' : 'play', 16); btn.setAttribute('aria-label', v ? 'Pause demo' : 'Play demo'); }
  kick();
}

on({ 'exanim-toggle': () => setPlaying(!playing) });

// called right after the info window opens (the observer covers later redraws)
export function startExAnim() { watch(); kick(); }
