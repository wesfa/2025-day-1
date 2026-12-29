// Waiting, done nicely. Two pieces used all over the app:
//  - Skeletons: soft blocks the shape of what's coming, shown while it loads. When the real thing arrives it takes
//    their place without anything jumping around (the "handoff").
//  - Progress buttons: the button you pressed fills up and says what it's doing. It stays locked until the job is
//    done, so a second tap can't start it twice. The fill is real progress when the app can measure it (then it
//    shows a percent too). When it can't, it's an estimate that slows down near the end and never reaches the end
//    until the job really is done.
import { icon } from './icons.js';
import { esc } from './util.js';

// ---------------- skeletons ----------------
export const skLine = (w = 100, cls = '') => `<span class="sk sk-line ${cls}" style="width:${w}%"></span>`;
export const skBlock = (cls = '', style = '') => `<span class="sk ${cls}"${style ? ` style="${style}"` : ''}></span>`;
// A list row the shape of a food row: icon, name, serving line, number
export const skRow = (i = 0) => `<div class="row static sk-row" aria-hidden="true">${skBlock('sk-ico')}<span class="row-main">${skLine(46 + ((i * 23) % 38))}${skLine(28 + ((i * 17) % 30), 'sk-sub')}</span>${skBlock('sk-kc')}${skBlock('sk-num')}</div>`;
export const skRows = (n = 4) => Array.from({ length: n }, (_, i) => skRow(i)).join('');
// What we're waiting on, for people and screen readers
export const skLabel = (text, act = '') => `<p class="sk-label" role="status"${act ? ` data-busy-label="${act}"` : ''}>${icon('hourglass', 16)}<span>${esc(text)}</span></p>`;
// A thin progress bar tied to a running job (see startBusy)
export const busyStrip = (act) => `<div class="bb-strip" data-busy="${act}" role="progressbar" aria-label="Progress"><span class="bb-fill" style="width:${pctNow(act)}%"></span></div>`;
// Mark freshly arrived content so it slides into the skeleton's spot
export function handoff(el) {
  if (!el) return;
  el.classList.remove('handoff');
  void el.offsetWidth;   // restart the reveal if it ran a moment ago
  el.classList.add('handoff');
  setTimeout(() => el.classList.remove('handoff'), 400);
}

// ---------------- progress buttons ----------------
const BUSY = new Map();        // act -> what that job is doing
const IDLE = new WeakMap();    // button -> what it showed before, put back when the job ends
const IDLE_BY_ACT = new Map(); // ...and for buttons drawn while busy (a screen redraw in the middle of a job)
let ticker = 0;
const clamp = (p) => Math.max(0, Math.min(1, p));
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const pctNow = (act) => { const s = BUSY.get(act); return s ? (s.shown * 100).toFixed(1) : 0; };

export const isBusy = (act) => BUSY.has(act);
export const busyState = (act) => BUSY.get(act) || null;

function inner(s, compact) {
  const ico = icon(s.ok ? 'check' : 'hourglass', compact ? 20 : 16);
  if (compact) return `<span class="bb-fill" style="width:${(s.shown * 100).toFixed(1)}%"></span><span class="bb-txt">${ico}</span>`;
  return `<span class="bb-fill" style="width:${(s.shown * 100).toFixed(1)}%"></span><span class="bb-txt">${ico}<span class="bb-lbl">${esc(s.label)}</span>${s.real && !s.ok ? `<span class="bb-pct">${Math.round(s.shown * 100)}%</span>` : ''}</span>`;
}
// btn() asks this: a button drawn while its job runs comes out busy (and remembers how to look afterwards)
export function busyButton(act, idleHtml, wasDisabled) {
  const s = BUSY.get(act);
  if (!s) return null;
  IDLE_BY_ACT.set(act, { html: idleHtml, off: wasDisabled });
  return { inner: inner(s, false), attrs: `disabled aria-busy="true" data-bb="${esc(s.key)}"` };
}

const els = (act) => document.querySelectorAll(`[data-act="${act}"], [data-busy="${act}"], [data-busy-label="${act}"]`);
function paint(s) {
  if (typeof document === 'undefined') return;
  const key = `${s.label}|${s.ok}|${s.real}`;
  s.key = key;
  for (const el of els(s.act)) {
    if (el.dataset.busyLabel) {   // a status line: just the words (and the percent when it's real)
      const t = el.querySelector('span:last-child') || el;
      const txt = s.real && !s.ok ? `${s.label} · ${Math.round(s.shown * 100)}%` : s.label;
      if (t.textContent !== txt) t.textContent = txt;
      continue;
    }
    if (el.dataset.busy) { const f = el.querySelector('.bb-fill'); if (f) f.style.width = `${(s.shown * 100).toFixed(1)}%`; el.setAttribute('aria-valuenow', Math.round(s.shown * 100)); continue; }
    const compact = el.classList.contains('bb-icon');
    if (!el.classList.contains('busy')) {
      IDLE.set(el, { html: el.innerHTML, off: el.disabled, w: el.style.minWidth });
      el.style.minWidth = `${el.offsetWidth}px`;   // keep its size so the row doesn't jump as the words change
      el.classList.add('busy');
      el.disabled = true;
      el.setAttribute('aria-busy', 'true');
    }
    if (el.dataset.bb !== key) { el.dataset.bb = key; el.innerHTML = inner(s, compact); continue; }
    const f = el.querySelector('.bb-fill'); if (f) f.style.width = `${(s.shown * 100).toFixed(1)}%`;
    const pc = el.querySelector('.bb-pct'); if (pc) pc.textContent = `${Math.round(s.shown * 100)}%`;
  }
}
function unpaint(act) {
  if (typeof document === 'undefined') return;
  const fallback = IDLE_BY_ACT.get(act);
  IDLE_BY_ACT.delete(act);
  for (const el of els(act)) {
    if (el.dataset.busy || el.dataset.busyLabel) continue;
    if (!el.classList.contains('busy') && !el.hasAttribute('aria-busy')) continue;
    const was = IDLE.get(el) || fallback;
    if (was) el.innerHTML = was.html;
    el.disabled = !!(was && was.off);
    el.style.minWidth = (IDLE.get(el) || {}).w || '';
    el.classList.remove('busy');
    el.removeAttribute('aria-busy');
    delete el.dataset.bb;
    IDLE.delete(el);
  }
}

function tick() {
  const t = now();
  for (const s of BUSY.values()) {
    if (s.ok) continue;
    if (s.real) s.shown += s.shown < s.target ? (s.target - s.shown) * 0.45 : Math.max(0, s.next - s.shown) * 0.04;   // between updates, edge toward the next step
    else s.shown = s.from + (s.to - s.from) * (1 - Math.exp((-2.2 * (t - s.t0)) / s.ms));   // ~90% of the way at the expected time, then slower
    paint(s);
  }
  if (!BUSY.size) { clearInterval(ticker); ticker = 0; }
}

// Start a job on the button(s) with data-act=act. Returns a controller:
//   stage(label, to, ms) - an estimated step: fill toward `to` (0-1), expected to take about ms
//   set(label, p, next)  - real progress, p from 0 to 1 (shows a percent); next = where the step under way ends
//   done(label)          - finished: a moment of "label ✓" on the button, then back to normal
//   end()                - back to normal now
export function startBusy(act, { label = 'Working', to = 0.9, ms = 3000 } = {}) {
  const prev = BUSY.get(act);
  if (prev) prev.ctl.end();
  const s = { act, label, real: false, target: 0, next: 0, shown: 0.03, from: 0.03, to, t0: now(), ms, ok: false, closing: false, key: '' };
  const ctl = {
    stage(lbl, toP = 0.9, msE = 3000) { if (BUSY.get(act) !== s) return ctl; Object.assign(s, { label: lbl, real: false, from: s.shown, to: Math.max(toP, s.shown), t0: now(), ms: msE }); paint(s); return ctl; },
    set(lbl, p, next) { if (BUSY.get(act) !== s) return ctl; if (lbl) s.label = lbl; s.real = true; s.target = clamp(p); s.next = clamp(next != null ? next : p); paint(s); return ctl; },
    label(lbl) { if (BUSY.get(act) !== s) return ctl; s.label = lbl; paint(s); return ctl; },
    done(lbl) {
      if (BUSY.get(act) !== s) return ctl;
      if (!lbl) return ctl.end();
      Object.assign(s, { ok: true, closing: true, label: lbl, shown: 1 });
      paint(s);
      setTimeout(() => ctl.end(), 1100);
      return ctl;
    },
    end() { if (BUSY.get(act) !== s) return ctl; BUSY.delete(act); unpaint(act); return ctl; },
    get closing() { return s.closing; },
  };
  s.ctl = ctl;
  BUSY.set(act, s);
  paint(s);
  if (!ticker) ticker = setInterval(tick, 100);
  return ctl;
}

// Run a job on a button: ignored if that button's job is already running. Ends the busy look when fn finishes,
// unless fn ended it with done(label), which keeps its little "finished" moment.
export async function withBusy(act, opts, fn) {
  if (BUSY.has(act)) return undefined;
  const c = startBusy(act, opts);
  try { return await fn(c); } finally { if (!c.closing) c.end(); }
}

// Estimated wait from how long the last few of these took (stored per kind)
export function expectedMs(list, fallback) {
  const xs = (list || []).filter((x) => x > 0).slice(-5).sort((a, b) => a - b);
  return xs.length ? xs[Math.floor(xs.length / 2)] : fallback;
}
